# -*- coding: utf-8 -*-
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import pandas as pd
import statsmodels.api as sm
import os
import httpx

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 👇 SECURELY PULLING AND CLEANING ENVIRONMENT VARIABLES
raw_url = os.environ.get("SUPABASE_URL", "")
raw_key = os.environ.get("SUPABASE_KEY", "")

SUPABASE_URL = raw_url.strip()
SUPABASE_KEY = raw_key.strip()

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY environment variables")

@app.get("/api/forecast")
def get_forecast():
    try:
        # 1. Fetch data using httpx (bypasses supabase-py bug)
        # We force the URL to be clean and use the apikey header only
        url = f"{SUPABASE_URL}/rest/v1/orders?select=created_at,total"
        
        # 👇 We use httpx.Headers to avoid the latin-1 encoding crash
        headers = httpx.Headers({
            "apikey": SUPABASE_KEY,
            "Accept": "application/json"
        })
        
        with httpx.Client() as client:
            response = client.get(url, headers=headers)
        
        if response.status_code != 200:
            raise Exception(f"Supabase Error: {response.text}")
            
        data = response.json()
        
        if len(data) < 30:
            raise HTTPException(status_code=400, detail="Not enough data to forecast yet (need at least 30 orders).")

        # 2. Process data
        df = pd.DataFrame(data)
        df['created_at'] = pd.to_datetime(df['created_at'], errors='coerce')
        df['total'] = pd.to_numeric(df['total'], errors='coerce').fillna(0)
        
        df = df.dropna(subset=['created_at'])
        df.set_index('created_at', inplace=True)
        
        daily_sales = df['total'].resample('D').sum().fillna(0) 

        # 3. Train Model
        model = sm.tsa.statespace.SARIMAX(
            daily_sales, 
            order=(1, 1, 1), 
            seasonal_order=(1, 1, 1, 7) 
        )
        results = model.fit(disp=False)

        # 4. Forecast
        forecast = results.get_forecast(steps=7)
        forecast_df = forecast.summary_frame()

        # 5. Format Output
        output = {
            "dates": [str(d) for d in forecast_df.index.strftime('%Y-%m-%d').tolist()],
            "predicted_revenue": [round(float(x), 2) for x in forecast_df['mean'].tolist()],
            "lower_bound": [round(float(x), 2) for x in forecast_df['mean_ci_lower'].tolist()],
            "upper_bound": [round(float(x), 2) for x in forecast_df['mean_ci_upper'].tolist()]
        }
        
        return JSONResponse(
            content=output,
            media_type="application/json; charset=utf-8"
        )

    except Exception as e:
        import traceback
        error_msg = traceback.format_exc()
        return JSONResponse(
            status_code=500,
            content={"detail": str(e), "traceback": error_msg},
            media_type="application/json; charset=utf-8"
        )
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

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "").strip()

@app.get("/api/forecast")
def get_forecast():
    try:
        # 1. FETCH HISTORICAL DATA (3 Years)
        url = f"{SUPABASE_URL}/rest/v1/historical_sales?select=date,revenue"
        
        headers = httpx.Headers({
            "apikey": SUPABASE_KEY,
            "Accept": "application/json"
        }, encoding="utf-8")
        
        with httpx.Client() as client:
            response = client.get(url, headers=headers)
        
        if response.status_code != 200:
            # Fallback to 'orders' if you haven't imported the CSV yet
            url = f"{SUPABASE_URL}/rest/v1/orders?select=created_at,total"
            with httpx.Client() as client:
                response = client.get(url, headers=headers)
            
            if response.status_code != 200:
                raise Exception(f"Supabase Error: {response.text}")
            data = response.json()
            df = pd.DataFrame(data)
            df['date'] = pd.to_datetime(df['created_at'], errors='coerce')
            df['revenue'] = pd.to_numeric(df['total'], errors='coerce').fillna(0)
        else:
            # Use the 3-year CSV data
            data = response.json()
            df = pd.DataFrame(data)
            df['date'] = pd.to_datetime(df['date'], errors='coerce')
            df['revenue'] = pd.to_numeric(df['revenue'], errors='coerce').fillna(0)

        # 2. Clean and Resample
        df = df.dropna(subset=['date'])
        df.set_index('date', inplace=True)
        daily_sales = df['revenue'].resample('D').sum().fillna(0) 

        # 3. Train SARIMAX Model
        model = sm.tsa.statespace.SARIMAX(
            daily_sales, 
            order=(1, 1, 1), 
            seasonal_order=(1, 1, 1, 7) # Weekly seasonality
        )
        results = model.fit(disp=False)

        # 4. Forecast next 7 days
        forecast = results.get_forecast(steps=7)
        forecast_df = forecast.summary_frame()

        # 5. Output Format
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
        return JSONResponse(
            status_code=500,
            content={"detail": str(e), "traceback": traceback.format_exc()},
            media_type="application/json; charset=utf-8"
        )
# -*- coding: utf-8 -*-
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import pandas as pd
import statsmodels.api as sm
import os
import requests
from datetime import datetime

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY environment variables")

@app.get("/api/forecast")
def get_forecast():
    try:
        # 👇 USE RAW HTTP REQUEST INSTEAD OF SUPABASE CLIENT
        # This bypasses any encoding bugs in the Python supabase library
        url = f"{SUPABASE_URL}/rest/v1/orders?select=created_at,total"
        headers = {
            "apikey": SUPABASE_KEY,
            "Authorization": f"Bearer {SUPABASE_KEY}",
            "Content-Type": "application/json; charset=utf-8",
            "Accept": "application/json; charset=utf-8"
        }
        
        response = requests.get(url, headers=headers)
        
        if response.status_code != 200:
            raise Exception(f"Supabase Error: {response.text}")
            
        # Force decode to utf-8 to ignore special characters
        data = response.json()
        
        if len(data) < 30:
            raise HTTPException(status_code=400, detail="Not enough data to forecast yet (need at least 30 orders).")

        # 2. Process data into a Pandas DataFrame
        df = pd.DataFrame(data)
        df['created_at'] = pd.to_datetime(df['created_at'])
        df.set_index('created_at', inplace=True)
        
        # Force total to numeric
        df['total'] = pd.to_numeric(df['total'], errors='coerce').fillna(0)
        
        # Group by day to get daily revenue
        daily_sales = df['total'].resample('D').sum().fillna(0) 

        # 3. Train SARIMAX Model
        model = sm.tsa.statespace.SARIMAX(
            daily_sales, 
            order=(1, 1, 1), 
            seasonal_order=(1, 1, 1, 7) 
        )
        results = model.fit(disp=False)

        # 4. Forecast next 7 days
        forecast = results.get_forecast(steps=7)
        forecast_df = forecast.summary_frame()

        # 5. Format for React
        output = {
            "dates": forecast_df.index.strftime('%Y-%m-%d').tolist(),
            "predicted_revenue": [round(float(x), 2) for x in forecast_df['mean'].tolist()],
            "lower_bound": [round(float(x), 2) for x in forecast_df['mean_ci_lower'].tolist()],
            "upper_bound": [round(float(x), 2) for x in forecast_df['mean_ci_upper'].tolist()]
        }
        
        return JSONResponse(
            content=output,
            media_type="application/json; charset=utf-8"
        )

    except Exception as e:
        # Return the full error so we can see exactly what line crashed
        import traceback
        error_msg = traceback.format_exc()
        return JSONResponse(
            status_code=500,
            content={"detail": str(e), "traceback": error_msg},
            media_type="application/json; charset=utf-8"
        )
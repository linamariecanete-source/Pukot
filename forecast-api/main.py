# -*- coding: utf-8 -*-
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import statsmodels.api as sm
import os
from datetime import datetime, timedelta
from supabase import create_client, Client

app = FastAPI()

# Allow your React app to talk to this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with your actual Vercel URL
    allow_methods=["*"],
    allow_headers=["*"],
)

# 👇 SECURELY PULLING FROM ENVIRONMENT VARIABLES (Render)
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY environment variables")

supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

@app.get("/api/forecast")
def get_forecast():
    try:
        # 1. Fetch the last 3 years of real sales data from Supabase
        response = supabase_client.table('orders').select('created_at, total').execute()
        data = response.data
        
        if len(data) < 30:
            raise HTTPException(status_code=400, detail="Not enough data to forecast yet.")

        # 2. Process data into a Pandas DataFrame
        df = pd.DataFrame(data)
        df['created_at'] = pd.to_datetime(df['created_at'])
        df.set_index('created_at', inplace=True)
        
        # Group by day to get daily revenue
        daily_sales = df['total'].resample('D').sum().fillna(0) 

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

        # 5. Format for React & Force UTF-8 casting
        output = {
            "dates": [str(date) for date in forecast_df.index.strftime('%Y-%m-%d').tolist()],
            "predicted_revenue": [float(x) for x in forecast_df['mean'].round(2).tolist()],
            "lower_bound": [float(x) for x in forecast_df['mean_ci_lower'].round(2).tolist()],
            "upper_bound": [float(x) for x in forecast_df['mean_ci_upper'].round(2).tolist()]
        }
        
        return output

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
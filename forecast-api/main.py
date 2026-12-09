# -*- coding: utf-8 -*-
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import pandas as pd
import statsmodels.api as sm
import os
from supabase import create_client, Client

app = FastAPI()

# Allow your React app to talk to this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with your actual Vercel URL
    allow_methods=["*"],
    allow_headers=["*"],
)

# 👇 SECURELY PULLING FROM ENVIRONMENT VARIABLES
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY environment variables")

# Initialize Supabase Client
supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Helper function to clean data
def safe_float(val):
    try:
        return float(val)
    except:
        return 0.0

@app.get("/api/forecast")
def get_forecast():
    try:
        # 1. Fetch the data using the official client
        response = supabase_client.table('orders').select('created_at, total').execute()
        data = response.data
        
        if len(data) < 30:
            raise HTTPException(status_code=400, detail="Not enough data to forecast yet. Need at least 30 orders.")

        # 2. Process data into a Pandas DataFrame
        df = pd.DataFrame(data)
        
        # Clean the columns
        df['created_at'] = pd.to_datetime(df['created_at'], errors='coerce')
        df['total'] = df['total'].apply(safe_float)
        
        # Drop any rows where the date couldn't be parsed
        df = df.dropna(subset=['created_at'])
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

        # 5. BULLETPROOF FORMATTING
        # We explicitly convert everything to standard Python types to avoid encoding crashes
        output = {
            "dates": [str(d) for d in forecast_df.index.strftime('%Y-%m-%d').tolist()],
            "predicted_revenue": [round(float(x), 2) for x in forecast_df['mean'].tolist()],
            "lower_bound": [round(float(x), 2) for x in forecast_df['mean_ci_lower'].tolist()],
            "upper_bound": [round(float(x), 2) for x in forecast_df['mean_ci_upper'].tolist()]
        }
        
        # Return using explicit UTF-8 JSON response
        return JSONResponse(
            content=output,
            media_type="application/json; charset=utf-8"
        )

    except HTTPException as he:
        raise he
    except Exception as e:
        # Return the full traceback if something goes wrong
        import traceback
        error_msg = traceback.format_exc()
        return JSONResponse(
            status_code=500,
            content={"detail": str(e), "traceback": error_msg},
            media_type="application/json; charset=utf-8"
        )
# -*- coding: utf-8 -*-
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import pandas as pd
import statsmodels.api as sm
import os
from supabase import create_client, Client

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

# Initialize Supabase
supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

@app.get("/api/forecast")
def get_forecast():
    try:
        # 1. Fetch the data
        response = supabase_client.table('orders').select('created_at, total').execute()
        data = response.data
        
        if len(data) < 30:
            raise HTTPException(status_code=400, detail="Not enough data to forecast yet.")

        # 2. Process data
        df = pd.DataFrame(data)
        df['created_at'] = pd.to_datetime(df['created_at'])
        df.set_index('created_at', inplace=True)
        
        # 3. Convert total to numeric and handle any weird strings
        df['total'] = pd.to_numeric(df['total'], errors='coerce').fillna(0)
        
        daily_sales = df['total'].resample('D').sum().fillna(0) 

        # 4. Train Model
        model = sm.tsa.statespace.SARIMAX(
            daily_sales, 
            order=(1, 1, 1), 
            seasonal_order=(1, 1, 1, 7) 
        )
        results = model.fit(disp=False)

        # 5. Forecast
        forecast = results.get_forecast(steps=7)
        forecast_df = forecast.summary_frame()

        # 6. BULLETPROOF OUTPUT: Clean strings and floats
        output = {
            "dates": forecast_df.index.strftime('%Y-%m-%d').tolist(),
            "predicted_revenue": [float(x) for x in forecast_df['mean'].round(2).tolist()],
            "lower_bound": [float(x) for x in forecast_df['mean_ci_lower'].round(2).tolist()],
            "upper_bound": [float(x) for x in forecast_df['mean_ci_upper'].round(2).tolist()]
        }
        
        # 👇 FORCE UTF-8 JSON RESPONSE
        return JSONResponse(
            content=output,
            media_type="application/json; charset=utf-8"
        )

    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"detail": str(e)},
            media_type="application/json; charset=utf-8"
        )
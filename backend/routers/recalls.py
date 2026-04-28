import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import User, Car
from auth import get_current_user

router = APIRouter(prefix="/api/recalls", tags=["recalls"])

NHTSA_URL = "https://api.nhtsa.gov/recalls/recallsByVehicle"


@router.get("/{car_id}")
def get_recalls(
    car_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")

    try:
        resp = httpx.get(
            NHTSA_URL,
            params={"make": car.make, "model": car.model, "modelYear": car.year},
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
    except httpx.HTTPError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch recalls from NHTSA",
        )

    results = data.get("results", [])

    recalls = []
    for r in results:
        recalls.append({
            "campaign_number": r.get("NHTSACampaignNumber", ""),
            "component": r.get("Component", ""),
            "summary": r.get("Summary", ""),
            "consequence": r.get("Consequence", ""),
            "remedy": r.get("Remedy", ""),
            "notes": r.get("Notes", ""),
            "report_date": r.get("ReportReceivedDate", ""),
            "manufacturer": r.get("Manufacturer", ""),
            "park_it": r.get("ParkIt", False),
            "park_outside": r.get("ParkOutSide", False),
            "ota_update": r.get("overTheAirUpdate", False),
        })

    return {
        "count": data.get("Count", 0),
        "car": f"{car.year} {car.make} {car.model}",
        "recalls": recalls,
    }

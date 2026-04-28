from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import User, Car, DriveLog
from schemas import DriveLogCreate, DriveLogOut, DriveLogFull
from auth import get_current_user

router = APIRouter(prefix="/api/cars", tags=["drive-logs"])


def _get_car(car_id: int, user: User, db: Session) -> Car:
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")
    return car


@router.get("/{car_id}/drive-logs", response_model=list[DriveLogOut])
def list_drive_logs(
    car_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_car(car_id, current_user, db)
    return (
        db.query(DriveLog)
        .filter(DriveLog.car_id == car_id)
        .order_by(DriveLog.created_at.desc())
        .all()
    )


@router.post("/{car_id}/drive-logs", response_model=DriveLogOut, status_code=status.HTTP_201_CREATED)
def create_drive_log(
    car_id: int,
    log_data: DriveLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_car(car_id, current_user, db)
    log = DriveLog(car_id=car_id, file_name=log_data.file_name, csv_data=log_data.csv_data)
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


@router.get("/{car_id}/drive-logs/{log_id}", response_model=DriveLogFull)
def get_drive_log(
    car_id: int,
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_car(car_id, current_user, db)
    log = db.query(DriveLog).filter(DriveLog.id == log_id, DriveLog.car_id == car_id).first()
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Drive log not found")
    return log


@router.delete("/{car_id}/drive-logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_drive_log(
    car_id: int,
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_car(car_id, current_user, db)
    log = db.query(DriveLog).filter(DriveLog.id == log_id, DriveLog.car_id == car_id).first()
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Drive log not found")
    db.delete(log)
    db.commit()

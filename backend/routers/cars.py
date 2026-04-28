from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import User, Car, Mod
from schemas import CarCreate, CarUpdate, CarOut, ModCreate, ModOut
from auth import get_current_user

router = APIRouter(prefix="/api/cars", tags=["cars"])


@router.get("/", response_model=list[CarOut])
def get_cars(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Car).filter(Car.user_id == current_user.id).order_by(Car.created_at.desc()).all()


@router.post("/", response_model=CarOut, status_code=status.HTTP_201_CREATED)
def create_car(
    car_data: CarCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = Car(**car_data.model_dump(), user_id=current_user.id)
    db.add(car)
    db.commit()
    db.refresh(car)
    return car


@router.put("/{car_id}", response_model=CarOut)
def update_car(
    car_id: int,
    car_data: CarUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")

    update_fields = car_data.model_dump(exclude_unset=True)
    for field, value in update_fields.items():
        setattr(car, field, value)

    db.commit()
    db.refresh(car)
    return car


@router.delete("/{car_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_car(
    car_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")

    db.delete(car)
    db.commit()


@router.get("/{car_id}/mods", response_model=list[ModOut])
def get_mods(
    car_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")
    return db.query(Mod).filter(Mod.car_id == car_id).order_by(Mod.created_at.desc()).all()


@router.post("/{car_id}/mods", response_model=ModOut, status_code=status.HTTP_201_CREATED)
def add_mod(
    car_id: int,
    mod_data: ModCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")
    mod = Mod(car_id=car_id, name=mod_data.name, status="planned")
    db.add(mod)
    db.commit()
    db.refresh(mod)
    return mod


@router.patch("/{car_id}/mods/{mod_id}", response_model=ModOut)
def update_mod_status(
    car_id: int,
    mod_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")
    mod = db.query(Mod).filter(Mod.id == mod_id, Mod.car_id == car_id).first()
    if not mod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mod not found")
    cycle = {"planned": "installed", "installed": "planned"}
    mod.status = cycle.get(mod.status, "planned")
    db.commit()
    db.refresh(mod)
    return mod


@router.delete("/{car_id}/mods/{mod_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_mod(
    car_id: int,
    mod_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id, Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Car not found")
    mod = db.query(Mod).filter(Mod.id == mod_id, Mod.car_id == car_id).first()
    if not mod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mod not found")
    db.delete(mod)
    db.commit()

from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., max_length=128)


class UserOut(BaseModel):
    id: int
    email: str
    created_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


class CarCreate(BaseModel):
    make: str = Field(..., min_length=1, max_length=100)
    model: str = Field(..., min_length=1, max_length=100)
    year: int = Field(..., ge=1900, le=2026)
    trim: Optional[str] = Field(None, max_length=100)
    engine: Optional[str] = Field(None, max_length=100)
    mileage: int = Field(..., ge=0, le=999999)
    nickname: Optional[str] = Field(None, max_length=100)
    color: Optional[str] = Field(None, max_length=50)


class CarUpdate(BaseModel):
    make: Optional[str] = Field(None, min_length=1, max_length=100)
    model: Optional[str] = Field(None, min_length=1, max_length=100)
    year: Optional[int] = Field(None, ge=1900, le=2026)
    trim: Optional[str] = Field(None, max_length=100)
    engine: Optional[str] = Field(None, max_length=100)
    mileage: Optional[int] = Field(None, ge=0, le=999999)
    nickname: Optional[str] = Field(None, max_length=100)
    color: Optional[str] = Field(None, max_length=50)


class CarOut(BaseModel):
    id: int
    make: str
    model: str
    year: int
    trim: Optional[str] = None
    engine: Optional[str] = None
    mileage: int
    nickname: Optional[str] = None
    color: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ModCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)


class ModOut(BaseModel):
    id: int
    car_id: int
    name: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class DriveLogCreate(BaseModel):
    file_name: str = Field(..., min_length=1, max_length=255)
    csv_data: str = Field(..., max_length=10_000_000)  # 10MB limit


class DriveLogOut(BaseModel):
    id: int
    car_id: int
    file_name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class DriveLogFull(DriveLogOut):
    csv_data: str


VALID_GOALS = {
    "Performance", "Handling & Suspension", "Exhaust & Sound",
    "Reliability & Longevity", "Aesthetics & Exterior", "Interior & Tech",
}
VALID_USE_CASES = {"Daily Driver", "Weekend Warrior", "Track/HPDE", "Track / HPDE", "Show Car"}
VALID_BUDGETS = {"Starter", "Enthusiast", "Serious", "Built"}


class TunePlanRequest(BaseModel):
    car_id: int
    goals: list[str] = Field(..., max_length=6)
    use_case: str = Field(..., max_length=50)
    budget: str = Field(..., max_length=50)
    notes: Optional[str] = Field(None, max_length=500)

    @classmethod
    def validate_choices(cls, values):
        return values


class CsvColumn(BaseModel):
    header: str = Field(..., min_length=1, max_length=120)
    samples: list[str] = Field(default_factory=list, max_length=5)


class MapCsvChannelsRequest(BaseModel):
    columns: list[CsvColumn] = Field(..., min_length=1, max_length=30)

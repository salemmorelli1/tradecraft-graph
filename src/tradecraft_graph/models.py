"""Validate inputs before passing commands to the portable game."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Level = Annotated[int, Field(ge=1, le=10)]
Mask = Annotated[int, Field(ge=0, le=7)]
Question = Annotated[int, Field(ge=0, le=4)]


class StrictInput(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class Settings(StrictInput):
    seed: int = Field(default=2026, ge=0, le=999_999_999)
    level: Level = 5
    mode: Literal["solo", "duel", "clock"] = "solo"


class Ask(StrictInput):
    type: Literal["ask"]
    kind: Question
    a: Mask
    b: Mask = 0


class ChangeLevel(StrictInput):
    type: Literal["level"]
    level: Level


class Advance(StrictInput):
    type: Literal["end", "pass"]


class RivalMove(StrictInput):
    type: Literal["rival"]
    id: Literal["dash", "quiet", "rest", "heat", "veil"]
    k: Question | None = None


class Submit(StrictInput):
    type: Literal["submit"]
    guess: list[Mask] = Field(min_length=4, max_length=4)


Command = Annotated[Ask | ChangeLevel | Advance | RivalMove | Submit, Field(discriminator="type")]

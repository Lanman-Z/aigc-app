from datetime import datetime
from typing import Literal
from uuid import uuid4

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


Mode = Literal["chat", "aigc"]
Role = Literal["user", "assistant"]


class Message(BaseModel):
    id: str | None = None
    role: Role
    content: str
    time: str | None = None


class ReplyRequest(BaseModel):
    mode: Mode = "chat"
    message: str = Field(min_length=1)
    history: list[Message] = Field(default_factory=list)


class ReplyResponse(BaseModel):
    message: Message


app = FastAPI(title="AIGC App API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "python": "3.12"}


@app.post("/api/reply", response_model=ReplyResponse)
def reply(request: ReplyRequest) -> ReplyResponse:
    content = (
        f"收到：{request.message}\n\n这是 Chat 模式的后端占位回复。"
        if request.mode == "chat"
        else f"已创建 AIGC 占位任务：{request.message}\n\n这里以后可以接图片、视频或其它生成能力。"
    )

    return ReplyResponse(
        message=Message(
            id=str(uuid4()),
            role="assistant",
            content=content,
            time=datetime.now().strftime("%H:%M"),
        )
    )

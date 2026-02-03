from fastapi import FastAPI
from pydantic import BaseModel
import requests
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

# Разрешаем запросы со всех доменов
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # для теста. Потом замените на ваши домены
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

class Message(BaseModel):
    text: str
    model: str = "qwen2.5:7b"  # ваша модель

@app.post("/chat")
async def chat(message: Message):
    """Основной эндпоинт для чата"""
    payload = {
        "model": message.model,
        "prompt": message.text,
        "stream": False
    }
    
    try:
        response = requests.post(
            "http://localhost:11434/api/generate",
            json=payload,
            timeout=60  # таймаут 60 секунд
        )
        return {"response": response.json()["response"]}
    except Exception as e:
        return {"error": str(e)}

@app.get("/health")
async def health():
    """Проверка работоспособности"""
    try:
        resp = requests.get("http://localhost:11434/api/tags", timeout=5)
        return {"status": "ok", "model": "qwen2.5:7b"}
    except:
        return {"status": "error", "message": "Ollama недоступен"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
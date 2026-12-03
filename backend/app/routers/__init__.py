from app.routers.health import router as health_router
from app.routers.topics import router as topics_router
from app.routers.quiz import router as quiz_router
from app.routers.tutor import router as tutor_router
from app.routers.scanner import router as scanner_router
from app.routers.progress import router as progress_router
from app.routers.dsa import router as dsa_router
from app.routers.dsa_teacher import router as dsa_teacher_router
from app.routers.dsa_practice import router as dsa_practice_router

__all__ = [
    "health_router",
    "topics_router",
    "quiz_router",
    "tutor_router",
    "scanner_router",
    "progress_router",
    "dsa_router",
    "dsa_teacher_router",
    "dsa_practice_router",
]

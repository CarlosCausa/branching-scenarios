# backend/main.py
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Dict, Tuple
from uuid import uuid4
from pathlib import Path
import shutil, json, csv, os

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
UPLOADS = BASE / "uploads"
DATA = BASE / "data"
SCENARIOS = DATA / "scenarios"
PUBLIC = BASE / "public"
ATTEMPTS_CSV = DATA / "attempts.csv"
FRONTEND_DIST = ROOT / "frontend" / "dist"
FRONTEND_ASSETS = FRONTEND_DIST / "assets"
FRONTEND_INDEX = FRONTEND_DIST / "index.html"

for p in [UPLOADS, DATA, SCENARIOS, PUBLIC]:
    p.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Branching Scenarios API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # endurecer en prod
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Servir estático de uploads y public
app.mount("/uploads", StaticFiles(directory=str(UPLOADS)), name="uploads")
app.mount("/public", StaticFiles(directory=str(PUBLIC)), name="public")

MediaType = Literal["video", "image"]

class Choice(BaseModel):
    id: str
    label: str
    nextSceneId: Optional[str] = None
    scoreDelta: int = 0
    feedback: Optional[str] = None

class Scene(BaseModel):
    id: str
    title: str
    media: Dict[str, str]  # {"type": "video"|"image", "assetId": "<id>"}
    prompt: str

    # ✅ NUEVO: modo de escena
    mode: Literal["choices", "continue"] = "choices"

    # ✅ CAMBIO: ya no es tupla fija, ahora es lista variable (0..3)
    choices: List[Choice] = Field(default_factory=list)

    # ✅ NUEVO: para escenas narrativas tipo "Siguiente"
    continueLabel: Optional[str] = "Siguiente"
    continueNextSceneId: Optional[str] = None

    end: Optional[bool] = False


class Scenario(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    initialSceneId: str
    scenes: Dict[str, Scene]
    version: Optional[str] = "0.1"

class Asset(BaseModel):
    id: str
    type: MediaType
    filename: str
    url: str
    width: Optional[int] = None
    height: Optional[int] = None
    durationSec: Optional[float] = None

def _ext_to_type(name: str) -> MediaType:
    ext = name.lower().split('.')[-1]
    return "video" if ext in {"mp4", "webm", "ogg", "mov", "m4v"} else "image"

@app.post("/api/assets/batch-upload", response_model=List[Asset])
async def batch_upload(files: List[UploadFile] = File(...)):
    assets: List[Asset] = []
    for f in files:
        if not f.filename:
            continue
        asset_id = str(uuid4())
        ext = f.filename.split(".")[-1]
        safe_name = f"{asset_id}.{ext}"
        dest = UPLOADS / safe_name
        with dest.open("wb") as buffer:
            shutil.copyfileobj(f.file, buffer)
        assets.append(Asset(
            id=asset_id,
            type=_ext_to_type(f.filename),
            filename=f.filename,
            url=f"/uploads/{safe_name}"
        ))
    return assets

@app.get("/api/assets", response_model=List[Asset])
def list_assets():
    # En MVP inferimos tipo y nombre desde archivo guardado
    result: List[Asset] = []
    for p in UPLOADS.iterdir():
        if not p.is_file():
            continue
        asset_id = p.stem
        url = f"/uploads/{p.name}"
        typ = _ext_to_type(p.name)
        result.append(Asset(id=asset_id, type=typ, filename=p.name, url=url))
    return result

@app.get("/api/scenarios", response_model=List[str])
def list_scenarios():
    return [p.stem for p in SCENARIOS.glob("*.json")]

@app.get("/api/scenario/{scenario_id}", response_model=Scenario)
def get_scenario(scenario_id: str):
    f = SCENARIOS / f"{scenario_id}.json"
    if not f.exists():
        raise HTTPException(404, "Scenario not found")
    return json.loads(f.read_text(encoding="utf-8"))

@app.post("/api/scenario", response_model=Scenario)
def upsert_scenario(payload: Scenario):
    # Validación flexible:
    # - mode="choices"   => 1..3 choices
    # - mode="continue"  => 0 choices + continueNextSceneId (o fin)
    for scene in payload.scenes.values():
        mode = getattr(scene, "mode", "choices")

        if mode == "choices":
            if not (1 <= len(scene.choices) <= 3):
                raise HTTPException(
                    400,
                    f'La escena {scene.id} (mode="choices") debe tener entre 1 y 3 opciones',
                )

        elif mode == "continue":
            if len(scene.choices) != 0:
                raise HTTPException(
                    400,
                    f'La escena {scene.id} (mode="continue") no debe tener opciones',
                )
            # permite fin si end=True, o si continueNextSceneId es None
            if not scene.end and not scene.continueNextSceneId:
                raise HTTPException(
                    400,
                    f'La escena {scene.id} (mode="continue") requiere continueNextSceneId o marcar end=True',
                )
        else:
            raise HTTPException(400, f"Modo inválido en escena {scene.id}: {mode}")

    f = SCENARIOS / f"{payload.id}.json"
    f.write_text(payload.model_dump_json(indent=2, ensure_ascii=False), encoding="utf-8")
    return payload


@app.post("/api/publish/{scenario_id}")
def publish_scenario(scenario_id: str):
    src = SCENARIOS / f"{scenario_id}.json"
    if not src.exists():
        raise HTTPException(404, "Scenario not found")
    dest_dir = PUBLIC / "scenarios" / scenario_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest_dir / "scenario.json")
    return {
        "ok": True,
        "publicUrl": f"/public/scenarios/{scenario_id}/scenario.json",
        "playerUrl": f"/play/{scenario_id}",
    }

class Attempt(BaseModel):
    scenarioId: str
    learnerId: Optional[str] = None
    totalScore: int
    maxScore: Optional[int] = None
    path: List[Dict[str, str]]  # [{"sceneId": "...", "choiceId": "..."}]

@app.post("/api/attempts")
def save_attempt(a: Attempt):
    header = ["scenarioId", "learnerId", "totalScore", "maxScore", "pathJson"]
    newfile = not ATTEMPTS_CSV.exists()
    with ATTEMPTS_CSV.open("a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if newfile:
            w.writerow(header)
        w.writerow([a.scenarioId, a.learnerId or "", a.totalScore, a.maxScore or "", json.dumps(a.path, ensure_ascii=False)])
    return {"ok": True}


if FRONTEND_ASSETS.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_ASSETS)), name="frontend-assets")


def _frontend_index() -> FileResponse:
    if not FRONTEND_INDEX.exists():
        raise HTTPException(
            503,
            "Frontend build not found. Run 'npm run build' in the frontend folder first.",
        )
    return FileResponse(FRONTEND_INDEX)


@app.get("/")
def serve_frontend_root():
    return _frontend_index()


@app.get("/dev")
def serve_frontend_editor():
    return _frontend_index()


@app.get("/play/{scenario_id}")
def serve_frontend_player(scenario_id: str):
    return _frontend_index()

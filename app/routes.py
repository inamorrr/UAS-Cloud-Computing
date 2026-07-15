from flask import Blueprint, jsonify, render_template, request
from sqlalchemy import text

from app import db
from app.models import Task

bp = Blueprint("api", __name__)


@bp.get("/")
def index():
    """Serve the simple web UI that talks to the JSON API below."""
    return render_template("index.html")


@bp.get("/health")
def health():
    """Health check endpoint used by Docker healthcheck and monitoring."""
    try:
        db.session.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception as exc:  # pragma: no cover - defensive
        db_status = f"error: {exc}"

    status_code = 200 if db_status == "ok" else 503
    return jsonify({"status": "ok", "database": db_status}), status_code


@bp.get("/tasks")
def list_tasks():
    tasks = Task.query.order_by(Task.id.asc()).all()
    return jsonify([t.to_dict() for t in tasks]), 200


@bp.get("/tasks/<int:task_id>")
def get_task(task_id):
    task = db.session.get(Task, task_id)
    if task is None:
        return jsonify({"error": "Task not found"}), 404
    return jsonify(task.to_dict()), 200


@bp.post("/tasks")
def create_task():
    data = request.get_json(silent=True) or {}
    title = data.get("title", "")

    if not isinstance(title, str) or not title.strip():
        return jsonify({"error": "Field 'title' wajib diisi dan tidak boleh kosong"}), 400

    task = Task(
        title=title.strip(),
        description=data.get("description"),
        completed=bool(data.get("completed", False)),
    )
    db.session.add(task)
    db.session.commit()
    return jsonify(task.to_dict()), 201


@bp.put("/tasks/<int:task_id>")
def update_task(task_id):
    task = db.session.get(Task, task_id)
    if task is None:
        return jsonify({"error": "Task not found"}), 404

    data = request.get_json(silent=True) or {}

    if "title" in data:
        if not isinstance(data["title"], str) or not data["title"].strip():
            return jsonify({"error": "Field 'title' tidak boleh kosong"}), 400
        task.title = data["title"].strip()

    if "description" in data:
        task.description = data["description"]

    if "completed" in data:
        task.completed = bool(data["completed"])

    db.session.commit()
    return jsonify(task.to_dict()), 200


@bp.delete("/tasks/<int:task_id>")
def delete_task(task_id):
    task = db.session.get(Task, task_id)
    if task is None:
        return jsonify({"error": "Task not found"}), 404

    db.session.delete(task)
    db.session.commit()
    return jsonify({"message": "Task deleted"}), 200

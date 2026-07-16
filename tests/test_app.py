import pytest

from app import create_app, db as _db


@pytest.fixture
def app():
    """Create an app instance backed by an in-memory SQLite DB for testing."""
    application = create_app(
        {
            "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            "TESTING": True,
        }
    )
    with application.app_context():
        _db.create_all()
        yield application
        _db.session.remove()
        _db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.get_json()["status"] == "ok"


def test_create_task_success(client):
    response = client.post("/tasks", json={"title": "Belajar Docker"})
    assert response.status_code == 201
    data = response.get_json()
    assert data["title"] == "Belajar Docker"
    assert data["completed"] is False


def test_create_task_missing_title_returns_400(client):
    response = client.post("/tasks", json={"description": "tanpa judul"})
    assert response.status_code == 400
    assert "error" in response.get_json()


def test_list_tasks_returns_created_task(client):
    client.post("/tasks", json={"title": "Tugas 1"})
    client.post("/tasks", json={"title": "Tugas 2"})

    response = client.get("/tasks")
    assert response.status_code == 200
    data = response.get_json()
    assert len(data) == 2


def test_update_task(client):
    create_resp = client.post("/tasks", json={"title": "Awal"})
    task_id = create_resp.get_json()["id"]

    update_resp = client.put(f"/tasks/{task_id}", json={"completed": True})
    assert update_resp.status_code == 200
    assert update_resp.get_json()["completed"] is False


def test_delete_task(client):
    create_resp = client.post("/tasks", json={"title": "Hapus saya"})
    task_id = create_resp.get_json()["id"]

    delete_resp = client.delete(f"/tasks/{task_id}")
    assert delete_resp.status_code == 200

    get_resp = client.get(f"/tasks/{task_id}")
    assert get_resp.status_code == 404


def test_get_nonexistent_task_returns_404(client):
    response = client.get("/tasks/9999")
    assert response.status_code == 404

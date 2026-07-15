import os
from flask import Flask
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def create_app(config_overrides=None):
    """Application factory.

    config_overrides lets tests inject a different DB (e.g. sqlite in-memory)
    without touching production configuration.
    """
    app = Flask(__name__)

    db_user = os.getenv("MYSQL_USER", "todo_user")
    db_password = os.getenv("MYSQL_PASSWORD", "todo_password")
    db_host = os.getenv("MYSQL_HOST", "db")
    db_port = os.getenv("MYSQL_PORT", "3306")
    db_name = os.getenv("MYSQL_DATABASE", "todo_db")

    default_uri = (
        f"mysql+pymysql://{db_user}:{db_password}@{db_host}:{db_port}/{db_name}"
    )

    app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv(
        "DATABASE_URL", default_uri
    )
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    if config_overrides:
        app.config.update(config_overrides)

    db.init_app(app)

    from app.routes import bp as api_bp
    app.register_blueprint(api_bp)

    with app.app_context():
        db.create_all()

    return app

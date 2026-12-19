def register_blueprints(app):
    from .auth_routes import auth_bp
    from .session_routes import session_bp
    from .shot_routes import shot_bp
    from .stat_routes import stat_bp

    for blueprint in (auth_bp, session_bp, shot_bp, stat_bp):
        app.register_blueprint(blueprint, url_prefix="/api")

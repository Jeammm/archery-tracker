from celery import Celery
from celery.signals import worker_process_init


def make_celery(app):
    celery = Celery(app.import_name)
    celery.conf.update(app.config["CELERY_CONFIG"])

    class ContextTask(celery.Task):
        def __call__(self, *args, **kwargs):
            with app.app_context():
                return self.run(*args, **kwargs)

    celery.Task = ContextTask

    @worker_process_init.connect(weak=False)
    def _reset_clients_after_fork(**_):
        # Prefork children inherit the parent's boto3 connection pool; two
        # children reading one socket corrupt each other's downloads.
        from project import storage

        storage.init_storage(app.config)

    return celery

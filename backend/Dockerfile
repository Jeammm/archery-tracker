FROM python:3.10-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONPATH=/app \
    PIP_NO_CACHE_DIR=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
# mediapipe pulls the GUI build of OpenCV; keep only the headless one.
RUN pip install -r requirements.txt \
    && pip uninstall -y opencv-contrib-python opencv-python 2>/dev/null; \
    pip install --force-reinstall --no-deps opencv-contrib-python-headless==4.10.0.84

COPY . .

RUN useradd --uid 10001 --create-home app && mkdir -p /tmp/archery && chown app /tmp/archery
USER app

EXPOSE 5000

CMD ["gunicorn", "-k", "eventlet", "-w", "1", "--bind", "0.0.0.0:5000", "--timeout", "120", "run:app"]

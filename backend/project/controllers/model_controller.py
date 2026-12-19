from datetime import datetime, timezone
from project.constants.constants import ACCOUNT_COLLECTION, MODEL_COLLECTION
from bson.objectid import ObjectId
from flask import jsonify, request
from ..db import db
import uuid
import cv2
import numpy as np
from project import storage

model_collection = db[MODEL_COLLECTION]
account_collection = db[ACCOUNT_COLLECTION]

def add_creator_to_models(models):
    """Helper function to add round results to each session and determine processing status."""
    for model in models:
        model['created_by'] = _account_name(model.get('created_by'), default='System')
        if model.get('updated_by'):
            model['updated_by'] = _account_name(model['updated_by'])
        if model.get('image_key'):
            model['model_path'] = storage.presign_get(model['image_key'])
    return models

def _account_name(account_id, default='Unknown'):
    if not account_id:
        return default
    account = account_collection.find_one({"_id": ObjectId(account_id)}, {"name": 1})
    return account['name'] if account else default

def convert_object_ids(data):
    """Helper function to convert ObjectId fields to strings."""
    for item in data:
        item['_id'] = str(item['_id'])
    return data

def get_models(user_id):
    try:            
        models = list(model_collection.find({}))
        models = add_creator_to_models(models)
        models = convert_object_ids(models)
        return jsonify(models)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def get_model_by_name(user_id, model):
    try:
        if model := model_collection.find_one({'model': model}):
            model = add_creator_to_models([model])[0]
            model = convert_object_ids([model])[0]
            return jsonify(model)
        else:
            return jsonify({'error': 'Model not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def create_model(user_id):
    try:
        form = request.form
        image = request.files.get("image")
        model_name = form.get("modelName")
        bullseye_point_x = form.get("bullseyePointX")
        bullseye_point_y = form.get("bullseyePointY")
        inner_diameter = form.get("innerDiameter")
        rings_amount = form.get("ringsAmount")

        if not image or not model_name or not bullseye_point_x or not bullseye_point_y or not inner_diameter or not rings_amount:
            return jsonify({'error': 'Model data in the request body is not completed'}), 400

        image_bytes = image.read()
        decoded = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_COLOR)
        if decoded is None:
            return jsonify({'error': 'The uploaded file is not a readable image'}), 400
        image_height, image_width = decoded.shape[:2]

        model_slug = "_".join(model_name.lower().split(" "))
        if model_collection.find_one({'model': model_slug}):
            return jsonify({'error': 'A model with this name already exists'}), 409

        image_key = f"models/{uuid.uuid4().hex}.jpg"
        ok, encoded = cv2.imencode('.jpg', decoded, [cv2.IMWRITE_JPEG_QUALITY, 92])
        storage.put_bytes(encoded.tobytes(), image_key, 'image/jpeg')

        created_date = datetime.now(timezone.utc)
        model_data = {
            "image_key": image_key,
            "bullseye_point": [int(bullseye_point_x), int(bullseye_point_y)],
            "inner_diameter_px": int(inner_diameter),
            "inner_diameter_inch": 1.5,
            "rings_amount": int(rings_amount),
            "model_name": model_name,
            "model": model_slug,
            "created_at": created_date,
            "model_size": [int(image_width), int(image_height)],
            "created_by": ObjectId(user_id)
        }
        result = model_collection.insert_one(model_data)

        return jsonify({
                "_id": str(result.inserted_id),
                "created_at": created_date,
                "model": model_name,
            }), 202

    except Exception as e:
        return jsonify({'error': str(e)}), 500

def update_model_by_id(user_id, model_id):
    try:
        form = request.form
        model_name = form.get("modelName")
        bullseye_point_x = form.get("bullseyePointX")
        bullseye_point_y = form.get("bullseyePointY")
        inner_diameter = form.get("innerDiameter")
        rings_amount = form.get("ringsAmount")

        if not model_name or not bullseye_point_x or not bullseye_point_y or not inner_diameter or not rings_amount:
            return jsonify({'error': 'Model data in the request body is not completed'}), 400

        if model := model_collection.find_one({'_id': ObjectId(model_id)}):
            updated_model_data = {
                "bullseye_point": [int(bullseye_point_x), int(bullseye_point_y)],
                "inner_diameter_px": int(inner_diameter),
                "inner_diameter_inch": 1.5,
                "rings_amount": int(rings_amount),
                "model_name": model_name,
                "updated_by": ObjectId(user_id)
            }
            result = model_collection.update_one({'_id': model["_id"]}, {'$set': updated_model_data})

            return jsonify({
                    "_id": model_id,
                    "model": model_name,
                }), 202
            
        else:
            return jsonify({'error': 'Model not found'}), 404


    except Exception as e:
        return jsonify({'error': str(e)}), 500

import os
import threading
import uuid
from flask import Flask, request, jsonify, render_template, send_from_directory
from shorts_generator import generate_shorts

app = Flask(__name__)

# In-memory task storage
tasks = {}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/generate', methods=['POST'])
def api_generate():
    data = request.json
    url = data.get('url')
    num_clips = int(data.get('num_clips', 3))
    mode = data.get('mode', 'local')
    
    if not url:
        return jsonify({"error": "URL is required"}), 400
        
    task_id = str(uuid.uuid4())
    tasks[task_id] = {"status": "processing", "progress": "Downloading and transcribing video...", "result": None, "error": None}
    
    def process_video(task_id, url, num_clips, mode):
        try:
            result = generate_shorts(
                youtube_url=url,
                num_clips=num_clips,
                aspect_ratio="9:16",
                download_format="720",
                mode=mode
            )
            
            # Convert absolute paths to relative URLs for the web app
            for short in result.get('shorts', []):
                clip_path = short.get('clip_url')
                if clip_path and os.path.exists(clip_path):
                    filename = os.path.basename(clip_path)
                    short['clip_url'] = f"/output/{filename}"
                    
            tasks[task_id]["status"] = "completed"
            tasks[task_id]["result"] = result
        except Exception as e:
            tasks[task_id]["status"] = "error"
            tasks[task_id]["error"] = str(e)

    thread = threading.Thread(target=process_video, args=(task_id, url, num_clips, mode))
    thread.start()
    
    return jsonify({"task_id": task_id})

@app.route('/api/status/<task_id>')
def api_status(task_id):
    task = tasks.get(task_id)
    if not task:
        return jsonify({"error": "Task not found"}), 404
    return jsonify(task)

@app.route('/output/<path:filename>')
def serve_output(filename):
    output_dir = os.path.join(os.getcwd(), 'output')
    return send_from_directory(output_dir, filename)

if __name__ == '__main__':
    os.makedirs('output', exist_ok=True)
    app.run(host='0.0.0.0', port=5050, debug=True, use_reloader=False)

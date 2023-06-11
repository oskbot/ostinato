#!/bin/bash

serve_dir() {
  local dir=${1:-"public/"}
  local serve_command=""

  if command -v npx >/dev/null; then
    echo "Serving with npx..."
    serve_command="npx serve $dir"
  elif command -v python3 >/dev/null; then
    echo "Serving with Python3..."
    serve_command="python3 -m http.server --directory $dir"
  elif command -v python >/dev/null; then
    echo "Serving with Python..."
    serve_command="python -m SimpleHTTPServer --directory $dir"
  else
    echo "No suitable command found to serve the static files. Please install npx or python."
    exit 1
  fi

  $serve_command &
}

## check for external dependencies
if ! command -v inotifywait >/dev/null; then
    echo "'inotifywait' command not found. Please install it and try again."
    exit 1
fi

if ! command -v emacs >/dev/null; then
    echo "'emacs' command not found. Please install it and try again."
    exit 1
fi

# start serving the static files
serve_dir $2

# command to run upon file changes
run_command=${1:-"emacs --batch --no-init-file --load ./.emacs.el --funcall ssg-build"}

# watch script
while true; do
  inotifywait -e modify,create,delete,move -r . --fromfile .inotifyignore && \
    $run_command
done

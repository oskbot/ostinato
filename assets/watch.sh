#!/bin/bash
## Used for emacs-ssg to listen for changes in a folder and rebuild it as a site/project

# Define a function to run when a SIGINT or SIGQUIT signal is received
handle_signal() {
  echo "Received interrupt or quit signal, cleaning up..."
  # If we have a PID, kill the process
  if [ -n "$serve_pid" ]; then
    kill "$serve_pid"
  fi
  exit 1
}

# Use the trap command to specify that the handle_signal function
# should be run when a SIGINT or SIGQUIT signal is received
trap handle_signal SIGINT SIGQUIT

## Used for emacs-ssg to listen for changes in a folder and rebuild it as a site/project

## check for external dependencies
if ! command -v inotifywait >/dev/null; then
    echo "'inotifywait' command not found. Please install it and try again."
    exit 1
fi

if ! command -v emacs >/dev/null; then
    echo "'emacs' command not found. Please install it and try again."
    exit 1
fi

## watch script
# start the server, [and]:
npx serve public/ &

# Save the PID of the process
serve_pid=$!

# enter the watch changes loop.
while true; do
  inotifywait -e modify,create,delete,move -r . --fromfile .inotifyignore && \
    emacs --batch --no-init-file --load ./.emacs.el --funcall ssg-build
done

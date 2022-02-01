#!/bin/bash
while true; do
inotifywait -e modify,create,delete,move -r . --fromfile ../.inotifyignore && \
emacs --batch --no-init-file --load ./assets/publish.el --funcall org-publish-all
done

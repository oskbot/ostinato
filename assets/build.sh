#!/bin/bash
emacs --batch --no-init-file --load ./assets/publish.el --funcall build-site

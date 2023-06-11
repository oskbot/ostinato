all : build

# watch for changes
watch:
	@echo "Listening for changes to rebuild & serve"
	emacs --batch --no-init-file --load ./.emacs.el --funcall ssg-watch
watch-sh:
	@echo "Listening for changes (with watch.sh) to rebuild & serve"
	./assets/watch.sh
build:
	emacs --batch --no-init-file --load ./.emacs.el --funcall ssg-build
	@echo "Project built into the './public' directory"
publish-pages:
	emacs --batch --no-init-file --load ./.emacs.el --funcall ssg-publish-pages
	@echo "Project exported as website"
preview: build
	@echo "Now running a local server to preview the most recent build"
	npx serve public

all : build
watch :
	./assets/watch.sh
build:
	emacs --batch --no-init-file --load ./.emacs.el --funcall ssg-build
publish :
	emacs --batch --no-init-file --load ./.emacs.el --funcall ssg-publish
serve :
	npx serve public

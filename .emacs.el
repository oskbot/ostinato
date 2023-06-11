;; publish.el --- Publish org-mode project
;; Author: urp

;;; Commentary:
;; This script will convert the org-mode files in this directory into an html site

;;; Code:

(require 'package)
(require 'org)
(require 'ox-publish)
(require 'filenotify)

(defvar ssg-root-path
	(or (getenv "SSG_ROOT_PATH") nil)
	"The root path of the site;
It needs no leading and no trailing slash
Examples:
=piano= for https://example.com/piano/
=piano/app= for https://example.com/piano/app/
")

(defun clean-publish-folder ()
	"clean the publish =./public= folder"
	(delete-directory "./public/" t))

(defun ssg-build ()
	"Build a version of the site in /public"
	(message (format "Building site for root path: %s" ssg-root-path))
	(let* ((site-asset-path (if ssg-root-path (format "/%s/assets" ssg-root-path) "/assets"))
					(my-head-extra (concat
													 (format "<link rel=\"stylesheet\" type=\"text/css\" href=\"%s/css/index.css\"/>" site-asset-path)
													 (format "<script type=\"module\" src=\"%s/js/index.js\"></script>" site-asset-path)))
					(site-attachments
						(regexp-opt '("css" "js"))))

		;; setting to nil, avoids "Author: x" at the bottom
		(setq user-full-name nil)

		(setq org-export-with-section-numbers nil
			org-export-with-smart-quotes t
			org-export-with-toc nil)

		(setq org-html-divs '((preamble "header" "top")
													 (content "main" "content")
													 (postamble "footer" "postamble"))
			org-html-container-element "section"
			org-html-metadata-timestamp-format "%Y-%m-%d"
			org-html-checkbox-type 'html
			org-html-html5-fancy t
			org-html-validation-link nil
			org-html-doctype "html5")

		(setq org-publish-project-alist
			(list
				(list "site-org"
					:base-directory "./content/"
					:base-extension "org"
					:exclude "./public/"
					:recursive t
					:publishing-function 'org-html-publish-to-html
					:publishing-directory "./public/"
					:auto-sitemap nil
					:html-head-extra my-head-extra
					)
				(list "site-static"
					:base-directory "./assets/"
					:exclude "./public/"
					:recursive t
					:base-extension site-attachments
					:publishing-directory "./public/assets/"
					:publishing-function 'org-publish-attachment
					)
				(list "site" :components '("site-org"))))

		(clean-publish-folder)
		(org-publish-all t)))

(defun ssg-publish-pages ()
	"publish site site in CI/CD context; updates packages & build"
	(ssg-refresh-packages)
	(ssg-build))

(defun ssg-refresh-packages ()
	"refresh packages"
	(package-initialize)
	(add-to-list 'package-archives '("elpa" . "https://elpa.gnu.org/packages/") t)
	(package-refresh-contents))

(defun ssg-watch ()
	"Use the watch shell script to listen for changes in the project"
	(shell-command "./assets/watch.sh"))

(defun ssg-watch-sentinel (process event)
  "This function will be called when the ssg-watch process changes status."
  (when (or (string-prefix-p "finished" event)
          (string-prefix-p "exited" event)
          (string-prefix-p "interrupt" event)
          (string-prefix-p "killed" event))
    (message "ssg-watch process stopped.")
    ;; Here we should stop the watch.sh process.
    ;; Unfortunately, we can't do it from here as we don't have its PID.
    ;; The cleanup should be handled in the bash script itself.
    ))

(defun ssg-watch ()
  "Use the watch shell script to listen for changes in the project."
  (interactive)
  (let ((process (start-process "ssg-watch" "*ssg-watch*" "/bin/bash" "./assets/watch.sh")))
    (set-process-sentinel process 'ssg-watch-sentinel)
    (message "ssg-watch started.")))


(provide 'publish)
;;; publish.el ends here

;; publish.el --- Publish org-mode project
;; Author: urp

;;; Commentary:
;; This script will convert the org-mode files in this directory into an html site

;;; Code:

(require 'package)
(require 'org)
(require 'ox-publish)

(defun clean-publish-folder ()
	"clean the publish =./public= folder"
	(delete-directory "./public/" t))

(defun ssg-build (&optional root-path)
	"Build a version of the site in /public"
	(message (format "Building site for root path: %s" root-path))
	(let* ((site-asset-root
					 (if root-path (format "/%s/assets" root-path) "/assets"))
				 (my-head-extra
						(concat
							(format "<link rel=\"stylesheet\" type=\"text/css\" href=\"%s/styles.css\"/>" site-asset-root)
							(format "<script type=\"module\" src=\"%s/script.js\"></script>" site-asset-root)))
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

(defun ssg-publish ()
	"publish the whole site in CI/CD context; it requires the right packages"
	(package-initialize)
	(add-to-list 'package-archives '("elpa" . "https://elpa.gnu.org/packages/") t)
	(package-refresh-contents)
	;; (package-install 'org-plus-contrib)
	;; (package-install 'htmlize)
	(let (site-root-path (car (last (split-string (getenv "CI_PROJECT_PATH") "/"))))
		(ssg-build site-root-path)))

(message (format "%s" process-environment))

(provide 'publish)
;;; publish.el ends here

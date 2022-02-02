;; publish.el --- Publish org-mode project
;; Author: urp

;;; Commentary:
;; This script will convert the org-mode files in this directory into an html site

;;; Code:

(require 'package)
(require 'org)
(require 'ox-publish)

(defun publish-site-content (plist file pubdir)
	"publish the content of the website at the right location"
	(org-html-publish-to-html plist file pubdir))

(defun build-site ()
	"Build a version of the site in /public"
	(let ((my-head-extra
					(concat
						"<link rel=\"icon\" type=\"image/x-icon\" href=\"/favicon.ico\"/>"
						"<link rel=\"stylesheet\" type=\"text/css\" href=\"assets/styles.css\"/>"
						"<script type=\"module\" src=\"/assets/script.js\"></script>"))
				 (site-attachments (regexp-opt '("css" "js"))))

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
					:publishing-function '(publish-site-content)
					:publishing-directory "./public/"
					:auto-sitemap nil
					:html-head-extra my-head-extra
					)
				(list "site-static"
					:base-directory "./assets/"
					:exclude "./public/"
					:recursive t
					:base-extension site-attachments
					:publishing-directory "./public/"
					:publishing-function 'org-publish-attachment
					)
				(list "site" :components '("site-org"))))

		(org-publish-all t)))

(defun publish-site ()
	"publish the whole site in CI/CD context; it requires the right packages"
	(package-initialize)
	(add-to-list 'package-archives '("elpa" . "https://elpa.gnu.org/packages/") t)
	(package-refresh-contents)
	(package-install 'org-plus-contrib)
	(package-install 'htmlize)
	(build-site))

(provide 'publish)
;;; publish.el ends here

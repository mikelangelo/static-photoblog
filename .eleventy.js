const { DateTime } = require("luxon");
const fs = require("fs");
const pluginRss = require("@11ty/eleventy-plugin-rss");
const pluginSyntaxHighlight = require("@11ty/eleventy-plugin-syntaxhighlight");
const pluginNavigation = require("@11ty/eleventy-navigation");
const markdownIt = require("markdown-it");
const markdownItAnchor = require("markdown-it-anchor");
const ExifReader = require('exifreader');

// Custom additions
require('dotenv').config();
const MinifyCSS = require("clean-css");
const slugify = require("slugify");
const { minify } = require("terser");


module.exports = function(eleventyConfig) {
	eleventyConfig.addPlugin(pluginRss);
	eleventyConfig.addPlugin(pluginSyntaxHighlight);
	eleventyConfig.addPlugin(pluginNavigation);
	eleventyConfig.setDataDeepMerge(true);


	eleventyConfig.addFilter("readableDate", dateObj => {
		return DateTime.fromJSDate(dateObj, {zone: 'utc'}).toFormat("dd LLL yyyy");
	});

	eleventyConfig.addFilter('postDateString', (dateObj) => {
		var dateObject = new Date(dateObj);
		return DateTime.fromJSDate(dateObject, {zone: 'utc'}).toFormat('LL-dd-yyyy');

	});

	// https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#valid-date-string
	eleventyConfig.addFilter('htmlDateString', (dateObj) => {
		return DateTime.fromJSDate(dateObj, {zone: 'utc'}).toFormat('yyyy-LL-dd');

	});


	// Get the first `n` elements of a collection.
	eleventyConfig.addFilter("head", (array, n) => {
		if( n < 0 ) {return array.slice(n);}
		return array.slice(0, n);
	});


	// Internal tags that group content but shouldn't get their own /tags/ page.
	// Keep in sync with the `filter` list in source/pages/tags.njk.
	const internalTags = ["all", "nav", "post", "posts", "photoblog", "articles"];
	const topicTags = (tags) => (tags || []).filter(tag => !internalTags.includes(tag));

	// A post's tags without the internal ones, for display
	eleventyConfig.addFilter("topicTags", topicTags);

	eleventyConfig.addCollection("tagList", function(collection) {
		let tagSet = new Set();
		collection.getAll().forEach(function(item) {
			// Skip drafts and scheduled posts hidden from the live site
			if (item.data.eleventyExcludeFromCollections) { return; }
			for (const tag of topicTags(item.data.tags)) {
				tagSet.add(tag);
			}
		});
		return [...tagSet];
	});


	// Custom - Extended
	// Minify CSS
	eleventyConfig.addFilter("minifyCSS", function(code) {
		return new MinifyCSS({
			level: {
				1: {
					specialComments: 0
				}
			}
		}).minify(code)['styles'];
	});


	// Creates a URL safe string
	eleventyConfig.addFilter("slugURL", function(urlString) {
		return slugify(urlString, {
			replacement: '-',
			remove: undefined,
			lower: true,
			strict: true
		});
	});


	// Estimated reading time for an article, e.g. "4 min read"
	eleventyConfig.addFilter("readingTime", function(html) {
		const words = String(html || "").replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length;
		return Math.max(1, Math.round(words / 225)) + " min read";
	});


	// Returns the current year
	eleventyConfig.addShortcode("dateYear", function() {
		/* {% dateYear %} */
		return DateTime.local().toFormat("yyyy");
	});


	// Reads EXIF data from a site image for the photoblog layout.
	// Usage: {% set exif = "/images/photoblog/my-photo.jpg" | photoExif %}
	// Takes the image's public path (as used in src) and reads the file from source/.
	// Missing fields come back as null so the template can skip them.
	const exifCache = new Map();
	eleventyConfig.addNunjucksAsyncFilter("photoExif", async function(imagePath, callback) {
		if (exifCache.has(imagePath)) {
			return callback(null, exifCache.get(imagePath));
		}

		const result = {
			camera: null, lens: null, focalLength: null, aperture: null,
			shutterSpeed: null, iso: null, captured: null, width: null, height: null
		};

		try {
			const filePath = "source" + imagePath;
			const tags = await ExifReader.load(filePath);
			const text = (name) => {
				const value = tags[name] && tags[name].description;
				return value === undefined || value === null || value === "" ? null : String(value).trim();
			};

			// Avoid "Canon Canon EOS R6m2" when the model already includes the make
			const make = text("Make");
			const model = text("Model");
			result.camera = model && make && !model.startsWith(make) ? `${make} ${model}` : (model || make);

			result.lens = text("LensModel") || text("Lens");
			result.focalLength = text("FocalLength");
			result.aperture = text("FNumber");
			result.shutterSpeed = text("ExposureTime") ? text("ExposureTime") + "s" : null;
			result.iso = text("ISOSpeedRatings");

			// "2024:06:22 19:54:21" -> Date for display
			const original = text("DateTimeOriginal");
			if (original) {
				const parsed = DateTime.fromFormat(original, "yyyy:MM:dd HH:mm:ss");
				if (parsed.isValid) {
					result.captured = parsed.toFormat("LLLL d, yyyy 'at' h:mm a");
				}
			}

			// Pixel dimensions from the JPEG itself, used for width/height attributes
			result.width = tags["Image Width"] ? tags["Image Width"].value : null;
			result.height = tags["Image Height"] ? tags["Image Height"].value : null;
		} catch (err) {
			console.warn(`[photoExif] Could not read EXIF for ${imagePath}: ${err.message}`);
		}

		exifCache.set(imagePath, result);
		callback(null, result);
	});



	// Returns a bootstrap icon
	eleventyConfig.addShortcode("icon", function(name) {
		/* {% icon house %} */
		let iconName = "node_modules/bootstrap-icons/icons/" + name + ".svg";
		return fs.readFileSync(iconName).toString();
	});


	// Accordion Code | Nunjucks Paired Shortcode
	// Easily create accordions without having to write tons of bootstrap HTML
	// {% accordion "Tab 1", "#my-accordion" %}
	// 		Content Goes Here
	// {% endaccordion %}
	eleventyConfig.addPairedNunjucksShortcode("accordion", function(content, title, parent) {
		let accordionID = slugify(title, {
			replacement: '-',
			remove: undefined,
			lower: true,
			strict: true
		});

		return `
		<div class="accordion-item">
			<h2 class="accordion-header" id="accordion-header-${accordionID}">
				<button class="accordion-button collapsed"
					    type="button"
					    data-bs-toggle="collapse"
					    data-bs-target="#accordion-${accordionID}"
					    aria-expanded="false"
					    aria-controls="accordion-${accordionID}">${title}</button>
			</h2>

			<div id="accordion-${accordionID}"
				 class="accordion-collapse collapse"
				 aria-labelledby="accordion-header-${accordionID}"
				 data-bs-parent="${parent}">
				<div class="accordion-body">
					${content}
				</div><!-- end padding -->
			</div><!-- end collapse -->
		</div><!-- end item -->
		`;
	});


	// Minify JS in production
	eleventyConfig.addNunjucksAsyncFilter("jsmin", async function (
		code,
		callback
	) {
		try {
			if(process.env.ENVIRONMENT === "production") {
				const minified = await minify(code);
				callback(null, minified.code);
			} else {
				callback(null, code);
			}
		} catch (err) {
			console.error("Terser error: ", err);
			// Fail gracefully.
			callback(null, code);
		}
	});


	// Eleventy will move these files to the _site folder on built
	eleventyConfig.addPassthroughCopy({"source/images": "images"});
	eleventyConfig.addPassthroughCopy({"source/pages/racemap": "racemap"});
	eleventyConfig.addPassthroughCopy({"source/pages/weekends": "weekends"});
	eleventyConfig.addPassthroughCopy({"source/manifest.json": "manifest.json"});
	eleventyConfig.addPassthroughCopy({"source/robots.txt": "robots.txt"});

	// If you want to have a standalone css file for bootstrap, uncomment this line
	// eleventyConfig.addPassthroughCopy({"source/_includes/partial-css/bootstrap.css": "css/bootstrap.css"});
	eleventyConfig.addPassthroughCopy({"source/_includes/gridzy/gridzy.min.css": "css/gridzy.min.css"});
	eleventyConfig.addPassthroughCopy({"source/_includes/partial-js/bootstrap.js": "js/bootstrap.js"});
	eleventyConfig.addPassthroughCopy({"source/_includes/gridzy/gridzy.min.js": "js/gridzy.min.js"});



	/* Markdown Overrides */
	let markdownLibrary = markdownIt({
		html: true,
		breaks: true,
		linkify: true
	}).use(markdownItAnchor, {
		// Adds id="..." to headings so sections can be linked to, without visible "#" links
		permalink: false
	});
	eleventyConfig.setLibrary("md", markdownLibrary);

	// Browsersync Overrides
	eleventyConfig.setBrowserSyncConfig({
		callbacks: {
			ready: function(err, browserSync) {
				const content_404 = fs.readFileSync('_site/404.html');

				browserSync.addMiddleware("*", (req, res) => {
					// Provides the 404 content without redirect.
					res.write(content_404);
					res.end();
				});
			},
		},
		ui: false,
		ghostMode: false
	});

	return {
		templateFormats: [
			"md",
			"njk",
			"html",
			"liquid"
		],


		markdownTemplateEngine: "njk",
		htmlTemplateEngine: "njk",
		dataTemplateEngine: "njk",

		// These are all optional, defaults are shown:
		dir: {
			input: ".",
			includes: "source/_includes",
			data: "source/_data",
			output: "_site"
		}
	};
};

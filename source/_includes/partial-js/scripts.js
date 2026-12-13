// Site header: adds a shadow once the page scrolls, hides the header while
// scrolling down and brings it back on scroll up. Stays visible while the
// mobile menu is open or something in the header has keyboard focus.
(function () {
	var header = document.querySelector(".site-header");
	if (!header) { return; }

	var menu = document.getElementById("navbarCollapse");
	var lastY = window.scrollY;
	var ticking = false;

	function update() {
		var y = window.scrollY;
		var menuOpen = menu && menu.classList.contains("show");
		var hasFocus = header.contains(document.activeElement);

		header.classList.toggle("site-header--scrolled", y > 10);

		if (y > lastY && y > 160 && !menuOpen && !hasFocus) {
			header.classList.add("site-header--hidden");
		} else if (y < lastY) {
			header.classList.remove("site-header--hidden");
		}

		lastY = y;
		ticking = false;
	}

	window.addEventListener("scroll", function () {
		if (!ticking) {
			window.requestAnimationFrame(update);
			ticking = true;
		}
	}, { passive: true });

	header.addEventListener("focusin", function () {
		header.classList.remove("site-header--hidden");
	});

	// Close the mobile menu after a link is tapped (matters for links within the same page)
	if (menu && window.bootstrap) {
		menu.addEventListener("click", function (event) {
			if (event.target.closest("a") && menu.classList.contains("show")) {
				window.bootstrap.Collapse.getOrCreateInstance(menu).hide();
			}
		});
	}

	update();
})();

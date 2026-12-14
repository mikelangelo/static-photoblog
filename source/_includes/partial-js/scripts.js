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

// Copy-email buttons: copy the address instead of opening a desktop mail app.
(function () {
	document.addEventListener('click', function (event) {
		var button = event.target.closest('.copy-email-btn');
		if (!button) return;
		var wrapper = button.closest('.copy-email');
		var label = button.querySelector('.copy-email-label');
		var status = wrapper.querySelector('[role="status"]');
		var address = button.getAttribute('data-copy');

		function done(message) {
			label.textContent = message;
			status.textContent = message === 'Copied' ? 'Email address copied' : '';
			clearTimeout(button._copyTimer);
			button._copyTimer = setTimeout(function () {
				label.textContent = 'Copy';
				status.textContent = '';
			}, 2000);
		}

		function selectAddress() {
			var range = document.createRange();
			range.selectNodeContents(wrapper.querySelector('.copy-email-address'));
			var selection = window.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
		}

		if (navigator.clipboard && window.isSecureContext) {
			navigator.clipboard.writeText(address).then(function () { done('Copied'); }, function () { selectAddress(); done('Press Ctrl+C'); });
		} else {
			selectAddress();
			done('Press Ctrl+C');
		}
	});
})();

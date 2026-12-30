function renderAll() {
	if (window.mermaid) {
		mermaid.initialize({ startOnLoad: false, theme: 'neutral', forceLegacyMathML: true });
		(async () => {
			await mermaid.run({ querySelector: '.mermaid' });
		})();
	}

	const blocks = document.querySelectorAll('.pseudocode');
	if (window.pseudocode && blocks.length > 0) {
		try {
			blocks.forEach((block, index) => {
				pseudocode.renderElement(block, {
					lineNumber: true,
					lineNumberPunc: ':',
					noEnd: false,
					captionCount: index,
				});
			});
		} catch (err) {
			blocks.forEach((el) => {
				el.style.color = 'red';
				el.textContent = 'Pseudocode error: ' + err.message + '\n\n' + el.textContent;
			});
		}
	}
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', renderAll);
} else {
	renderAll();
}

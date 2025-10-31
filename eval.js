async function onBotPlay(game, playerNumber) {
	try {
		const res = await fetch("http://localhost:5500/lifeAsDevBotScript.js", {
			cache: "no-store",
		});
		if (!res.ok) throw new Error("Failed to fetch bot script");

		const text = await res.text();

		// Evaluamos el script remoto
		eval(text);

		// Si el script define una función onBotPlay, la ejecutamos
		if (typeof onBotPlay === "function") {
			return await onBotPlay(game, playerNumber);
		} else {
			console.warn("El script no define onBotPlay");
		}
	} catch (e) {
		console.error("Error ejecutando onBotPlay remoto:", e);
	}
}

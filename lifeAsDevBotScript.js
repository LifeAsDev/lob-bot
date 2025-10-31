const infWidth = 30;
const flanksList = [366, 1074];
let objetiveTarget = null;
let gameGlobal = null;
let centerOfMainLine = 0;
const botMemory = {
	mode: "Hold", // "Advance", "Hold", "Fallback"
	lastRotation: 0,
};
const OrderType = {
	Move: 1,
	FireAndAdvance: 4,
	Fallback: 6,
};
function onBotPlay(game, playerNumber) {
	// Your bot logic here
	gameGlobal = game;
	if (game.turnNumber === 0) return startPositions(game, playerNumber);

	return battlePhaseOrders(playerNumber);
}
function startPositions(game, playerNumber) {
	const deploymentZone = game.map.deploymentZones.find(
		(zone) => zone.team === playerNumber
	);
	const myUnits = game.getUnitsOfPlayer(playerNumber);

	const infUnits = myUnits.filter(
		(unit) =>
			unit.category?.toLowerCase().includes("infantry") &&
			unit.category?.toLowerCase() !== "skirmishinfantry"
	);
	const cavUnits = myUnits.filter((unit) =>
		unit.category?.toLowerCase().includes("cavalry")
	);
	const artyUnits = myUnits.filter((unit) =>
		unit.category?.toLowerCase().includes("artillery")
	);
	const skirmishUnits = myUnits.filter((unit) =>
		unit.category?.toLowerCase().includes("skirmishinfantry")
	);

	const objectives = game.getObjectives();
	const alliedObjective = objectives.find((obj) => obj.team === playerNumber);

	const flankSeparation = 80; // distancia entre inf y caballería
	const mainLineWidth = infUnits.length * infWidth;
	const chosenFlank = flanksList[Math.floor(Math.random() * flanksList.length)];
	/* 	const chosenFlank = flanksList[1]; */ const artySeparation = 0; // separación detrás de la línea
	const artySpacing = 100; // espacio entre piezas
	const skirmishSpacing = 120; // más espacio entre unidades ligeras
	const skirmishOffsetY = -300; // un poco adelante (negativo = hacia el enemigo)

	let startX;
	if (chosenFlank === flanksList[0]) {
		startX = chosenFlank - 2 * infWidth;
	} else {
		startX = chosenFlank - mainLineWidth + 2 * infWidth;
	}

	// -------------------
	// 🪶 INFANTRY FORMATION
	// -------------------
	const orders = infUnits.map((unit, index) => {
		const x = startX + index * infWidth;
		const y = deploymentZone.y;
		return {
			type: 5,
			id: unit.id,
			pos: [x, y],
			rotation: degToRad(270),
		};
	});
	centerOfMainLine = startX + (infUnits.length * infWidth) / 2;

	// -------------------
	// 🐎 CAVALRY FORMATION
	// -------------------
	const half = Math.ceil(cavUnits.length / 2);
	const leftCav = cavUnits.slice(0, half);
	const rightCav = cavUnits.slice(half);

	const leftCavStartX =
		startX - flankSeparation - (leftCav.length * infWidth) / 2;
	const rightCavStartX =
		startX + mainLineWidth + flankSeparation - (rightCav.length * infWidth) / 2;

	leftCav.forEach((unit, index) => {
		const x = leftCavStartX + index * infWidth;
		const y = deploymentZone.y;
		orders.push({
			type: 5,
			id: unit.id,
			pos: [x, y],
			rotation: degToRad(270),
		});
	});

	rightCav.forEach((unit, index) => {
		const x = rightCavStartX + index * infWidth;
		const y = deploymentZone.y;
		orders.push({
			type: 5,
			id: unit.id,
			pos: [x, y],
			rotation: degToRad(270),
		});
	});

	// -------------------
	// 💣 ARTILLERY FORMATION
	// -------------------
	if (artyUnits.length > 0) {
		const artyLineWidth = artyUnits.length * artySpacing;
		const centerOfInfLine = startX + mainLineWidth / 2;
		const artyStartX = centerOfInfLine - artyLineWidth / 2;
		const artyY = deploymentZone.y + artySeparation;

		artyUnits.forEach((unit, index) => {
			const x = artyStartX + index * artySpacing;
			orders.push({
				type: 5,
				id: unit.id,
				pos: [x, artyY],
				rotation: degToRad(270),
			});
		});
	}

	// -------------------
	// 🪶 SKIRMISH FORMATION
	// -------------------

	if (skirmishUnits.length > 0) {
		const skirmishLineWidth = skirmishUnits.length * skirmishSpacing;
		const centerOfInfLine = startX + mainLineWidth / 2;
		const skirmishStartX =
			centerOfInfLine - ((skirmishUnits.length - 1) * skirmishSpacing) / 2;
		const skirmishY = deploymentZone.y + skirmishOffsetY;

		skirmishUnits.forEach((unit, index) => {
			const x = skirmishStartX + index * skirmishSpacing;
			orders.push({
				type: 5,
				id: unit.id,
				pos: [x, skirmishY],
				rotation: degToRad(270),
			});
		});
	}

	if (alliedObjective) {
		const zone = game.map.deploymentZones.find(
			(zone) => zone.team === playerNumber
		);

		// Posición Y lo más atrás posible dentro del deployment zone
		const isBottom = playerNumber === 1;
		const objectiveY = isBottom ? zone.y + zone.height - 50 : zone.y + 50;

		// Posición X alineada con la línea de infantería
		const centerOfInfLine = startX + mainLineWidth / 2;
		const objectiveX = centerOfInfLine;

		// Crear orden de tipo 5 para posicionar el objetivo
		orders.push({
			type: 5,
			id: alliedObjective.id,
			pos: [objectiveX, objectiveY],
		});
	}
	return {
		orders,
		autofireConfigChanges: [],
	};
}

function battlePhaseOrders(playerNumber) {
	if (!globalThis.botMemory) globalThis.botMemory = {};
	const botMemory = globalThis.botMemory;

	const myUnits = gameGlobal.getUnitsOfPlayer(playerNumber);
	const infUnits = myUnits.filter(
		(u) =>
			u.category?.toLowerCase().includes("infantry") &&
			u.category?.toLowerCase() !== "skirmishinfantry"
	);
	if (!infUnits.length) return { orders: [], autofireConfigChanges: [] };

	const enemyUnits = gameGlobal
		.getUnitsOfPlayer(playerNumber === 1 ? 2 : 1)
		.filter(
			(u) =>
				u.category?.toLowerCase().includes("infantry") &&
				u.category?.toLowerCase() !== "skirmishinfantry"
		);

	const allObjectives = gameGlobal.getObjectives();
	const myObjectives = allObjectives.filter((o) => o.team === playerNumber);
	const myNeutralObjectives = myObjectives.filter((o) => o.type === 1);
	const neutralObjectives = allObjectives.filter((o) => o.team === 0);
	const enemyObjectives = allObjectives.filter(
		(o) => o.team !== playerNumber && o.type === 2
	);

	// 🧭 1. Elegir objetivo de prioridad
	let targetObjective = null;

	const ownedNeutral = allObjectives.find(
		(o) => o.team === playerNumber && o.type === 1
	);

	if (myNeutralObjectives.length > 0) {
		targetObjective = ownedNeutral;
	} else {
		// No tenemos neutral capturado → ir al neutral más cercano
		if (neutralObjectives.length > 0) {
			const lineCenter = getCenter(infUnits);
			targetObjective = getClosestObjective(lineCenter, neutralObjectives);
		} else {
			// No hay neutrales disponibles → ir al principal enemigo
			targetObjective = enemyObjectives.length ? enemyObjectives[0] : null;
		}
	}

	// 🗺️ 2. Dirección hacia el objetivo elegido
	// Centro enemigo y objetivo
	const myCenter = getCenter(infUnits);
	const enemyCenter = getCenter(enemyUnits);

	const distEnemy = Math.hypot(
		enemyCenter.x - myCenter.x,
		enemyCenter.y - myCenter.y
	);
	const ENEMY_NEAR_RANGE = 300; // puedes ajustar este umbral
	const enemyIsNear = distEnemy < ENEMY_NEAR_RANGE;
	let targetPos = {
		x: targetObjective.position.x,
		y: targetObjective.position.y,
	};
	let lineCenter = {
		x: 0,
		y: 0,
	};
	let rotationAngle = 0;
	if (!enemyIsNear) {
		targetPos = targetObjective.position;

		const faceVec = {
			x: enemyCenter.x - targetPos.x,
			y: enemyCenter.y - targetPos.y,
		};
		const faceAngle = Math.atan2(faceVec.y, faceVec.x);

		// vector hacia el aliado desde el objetivo
		const allyObjective = myObjectives.find((o) => o.type === 2);
		const allyPos = allyObjective.position;
		const toAllyVec = {
			x: allyPos.x - targetPos.x,
			y: allyPos.y - targetPos.y,
		};
		const cross = faceVec.x * toAllyVec.y - faceVec.y * toAllyVec.x;

		// lateral depende del signo del cross
		const lateralAngle = faceAngle + (cross > 0 ? Math.PI / 2 : -Math.PI / 2);
		const lateralShift = 100;

		const shiftedLineCenter = {
			x: targetPos.x + Math.cos(lateralAngle) * lateralShift,
			y: targetPos.y + Math.sin(lateralAngle) * lateralShift,
		};

		const pivotal = targetObjective.position;

		const faceAngleUpdated = Math.atan2(
			enemyCenter.y - shiftedLineCenter.y,
			enemyCenter.x - shiftedLineCenter.x
		);
		const dx = shiftedLineCenter.x - pivotal.x;
		const dy = shiftedLineCenter.y - pivotal.y;
		const deltaAngle = normalizeAngle(faceAngleUpdated - faceAngle);

		const rotatedX = dx * Math.cos(deltaAngle) - dy * Math.sin(deltaAngle);
		const rotatedY = dx * Math.sin(deltaAngle) + dy * Math.cos(deltaAngle);

		const rotatedLineCenter = {
			x: pivotal.x + rotatedX,
			y: pivotal.y + rotatedY,
		};
		rotationAngle = faceAngle;
		lineCenter = shiftedLineCenter;
	} // ---- Bloque combate: sistema de cuerda (rope) ----
	else {
		const orders = [];
		const units = infUnits;

		const groupDistance = 50;
		const enemyGroups = [];
		const visited = new Set();

		for (let i = 0; i < enemyUnits.length; i++) {
			if (visited.has(i) || enemyUnits[i].isRoutingOrRecovering()) continue;

			const group = [enemyUnits[i]];
			visited.add(i);

			let changed = true;
			let loopBreaker = 0;
			while (changed) {
				changed = false;
				for (let j = 0; j < enemyUnits.length; j++) {
					if (visited.has(j) || enemyUnits[i].isRoutingOrRecovering()) continue;
					// Si algún miembro del grupo está a menos de 50 del enemigo j, lo agregamos al grupo
					for (const member of group) {
						const dx = enemyUnits[j].position.x - member.position.x;
						const dy = enemyUnits[j].position.y - member.position.y;
						if (Math.hypot(dx, dy) < groupDistance) {
							group.push(enemyUnits[j]);
							visited.add(j);
							changed = true;
							break;
						}
					}
				}
				loopBreaker++;
				if (loopBreaker > 100) {
					console.warn(
						"⚠️ Loop breaker activado: se alcanzó el máximo de iteraciones"
					);
					break;
				}
			}

			enemyGroups.push(group);
		}
		// ===== Crear grupos aliados espejo =====
		const mirrorGroups = [];
		const assignedAllies = new Set();

		for (const enemyGroup of enemyGroups) {
			// centro del grupo enemigo
			const enemyCenter = {
				x: enemyGroup.reduce((s, e) => s + e.position.x, 0) / enemyGroup.length,
				y: enemyGroup.reduce((s, e) => s + e.position.y, 0) / enemyGroup.length,
			};

			// aliados aún no asignados
			const freeAllies = units.filter(
				(u) => !assignedAllies.has(u.id) && !u.isRoutingOrRecovering()
			);

			const allyGroup = [];

			for (let i = 0; i < enemyGroup.length; i++) {
				// calcular centro dinámico de los aliados ya elegidos para este grupo
				const currentAllyCenter = allyGroup.length
					? {
							x:
								allyGroup.reduce((s, a) => s + a.position.x, 0) /
								allyGroup.length,
							y:
								allyGroup.reduce((s, a) => s + a.position.y, 0) /
								allyGroup.length,
					  }
					: null;

				// seleccionar el aliado más cercano al centro combinado
				let bestAlly = null;
				let bestDist = Infinity;

				for (const u of freeAllies) {
					// centro de referencia: solo enemigo para el primero, enemigo + aliados para el resto
					const ref = currentAllyCenter
						? {
								x: (enemyCenter.x + currentAllyCenter.x) / 2,
								y: (enemyCenter.y + currentAllyCenter.y) / 2,
						  }
						: enemyCenter;

					const dist = Math.hypot(u.position.x - ref.x, u.position.y - ref.y);

					if (dist < bestDist) {
						bestDist = dist;
						bestAlly = u;
					}
				}

				if (bestAlly) {
					allyGroup.push(bestAlly);
					assignedAllies.add(bestAlly.id);
					// quitarlo de freeAllies para no seleccionarlo otra vez
					freeAllies.splice(freeAllies.indexOf(bestAlly), 1);
				}
			}

			mirrorGroups.push({ enemyGroup, allyGroup });
		}

		for (const { enemyGroup, allyGroup } of mirrorGroups) {
			// 🧭 Centros
			if (allyGroup.length === 0) continue;
			const enemyCenter = {
				x: enemyGroup.reduce((s, e) => s + e.position.x, 0) / enemyGroup.length,
				y: enemyGroup.reduce((s, e) => s + e.position.y, 0) / enemyGroup.length,
			};

			const allyCenter = {
				x: allyGroup.reduce((s, u) => s + u.position.x, 0) / allyGroup.length,
				y: allyGroup.reduce((s, u) => s + u.position.y, 0) / allyGroup.length,
			};

			// 🎯 Dirección hacia el enemigo
			const angle = Math.atan2(
				enemyCenter.y - allyCenter.y,
				enemyCenter.x - allyCenter.x
			);

			// 🔹 Vector lateral (perpendicular)
			const lateralAngle = angle + Math.PI / 2;

			// 🧭 Ordenar aliados según su posición lateral actual
			allyGroup.sort((a, b) => {
				const aProj =
					(a.position.x - allyCenter.x) * Math.cos(lateralAngle) +
					(a.position.y - allyCenter.y) * Math.sin(lateralAngle);
				const bProj =
					(b.position.x - allyCenter.x) * Math.cos(lateralAngle) +
					(b.position.y - allyCenter.y) * Math.sin(lateralAngle);
				return aProj - bProj;
			});

			// 🔹 Separación entre unidades
			const spacing = 30;
			const half = (allyGroup.length - 1) / 2;

			// 📏 Asignar posiciones coordinadas
			for (let i = 0; i < allyGroup.length; i++) {
				const offset = (i - half) * spacing;
				const targetX = allyCenter.x + Math.cos(lateralAngle) * offset;
				const targetY = allyCenter.y + Math.sin(lateralAngle) * offset;

				allyGroup[i].formationTarget = {
					x: targetX,
					y: targetY,
					faceAngle: normalizeAngle(angle),
				};
			}

			// ✅ Verificar si están en posición
			let allInPosition = true;
			for (const unit of allyGroup) {
				if (!unit.formationTarget) {
					allInPosition = false;
					break;
				}
				const dx = unit.position.x - unit.formationTarget.x;
				const dy = unit.position.y - unit.formationTarget.y;
				const dist = Math.hypot(dx, dy);
				if (dist > 40) {
					allInPosition = false;
					break;
				}
			}

			// 🪖 Generar una sola orden por unidad
			if (allInPosition) {
				let closestEnemy = null;
				let bestDist = Infinity;

				for (const enemy of enemyGroup) {
					const dx = enemy.position.x - allyCenter.x;
					const dy = enemy.position.y - allyCenter.y;
					const dist = Math.hypot(dx, dy);

					if (dist < bestDist) {
						bestDist = dist;
						closestEnemy = enemy;
					}
				}

				let newCenter = { ...enemyCenter };

				if (closestEnemy) {
					// 🧭 Vector desde enemigo hacia aliados
					const dx = allyCenter.x - closestEnemy.position.x;
					const dy = allyCenter.y - closestEnemy.position.y;
					const dist = Math.hypot(dx, dy) || 1; // evitar div 0

					// 📍 newCenter a 40 unidades del enemigo, en dirección hacia los aliados
					newCenter = {
						x: closestEnemy.position.x + (dx / dist) * 40,
						y: closestEnemy.position.y + (dy / dist) * 40,
					};
				}

				for (let i = 0; i < allyGroup.length; i++) {
					const ally = allyGroup[i];
					const offset = (i - half) * spacing;
					const targetX = newCenter.x + Math.cos(lateralAngle) * offset;
					const targetY = newCenter.y + Math.sin(lateralAngle) * offset;
					// 🧮 Distancias al centro enemigo
					const distNow = Math.hypot(
						ally.position.x - enemyCenter.x,
						ally.position.y - enemyCenter.y
					);
					const distTarget = Math.hypot(
						targetX - enemyCenter.x,
						targetY - enemyCenter.y
					);

					// ⚖️ Si ya están más adelante que el punto ideal, retroceden
					const shouldFallback = distNow < distTarget;

					const orderType = shouldFallback
						? OrderType.Fallback
						: OrderType.FireAndAdvance;

					orders.push({
						type: orderType,
						id: ally.id,
						path: [[targetX, targetY]],
						rotation: normalizeAngle(angle),
						toolTip: "En posición, atacando",
					});
				}
			} else {
				// 🧭 Mantener formación actual
				for (const unit of allyGroup) {
					const { formationTarget } = unit;

					// 🧩 Buscar enemigo más cercano a esta unidad
					let closestEnemy = null;
					let bestDist = Infinity;

					for (const enemy of enemyGroup) {
						const dx = enemy.position.x - unit.position.x;
						const dy = enemy.position.y - unit.position.y;
						const dist = Math.hypot(dx, dy);
						if (dist < bestDist) {
							bestDist = dist;
							closestEnemy = enemy;
						}
					}

					if (!closestEnemy) continue;

					// Distancia actual de la unidad al enemigo
					const distNow = Math.hypot(
						unit.position.x - closestEnemy.position.x,
						unit.position.y - closestEnemy.position.y
					);

					// Distancia del formationTarget al enemigo
					const distTarget = Math.hypot(
						formationTarget.x - closestEnemy.position.x,
						formationTarget.y - closestEnemy.position.y
					);

					// ⚖️ Decidir tipo de orden
					let orderType;
					if (bestDist > 160) {
						orderType = OrderType.FireAndAdvance; // enemigo lejos → avanzar
					} else {
						orderType =
							distTarget < distNow
								? OrderType.FireAndAdvance
								: OrderType.Fallback;
					}

					orders.push({
						type: orderType,
						id: unit.id,
						path: [[formationTarget.x, formationTarget.y]],
						rotation: formationTarget.faceAngle,
						toolTip: `Moviéndose a formación ${bestDist} ${distTarget.toFixed(
							1
						)} ${distNow.toFixed(1)}`,
					});
				}
			}
		}
		console.log(orders);
		return {
			orders,
			autofireConfigChanges: [],
		};
	}

	// 0.3 = prioriza mirar enemigo, 0.7 = prioriza moverse hacia objetivo

	const avgEnemyDist = enemyUnits.length
		? Math.min(
				...enemyUnits.map((e) =>
					Math.hypot(e.position.x - lineCenter.x, e.position.y - lineCenter.y)
				)
		  )
		: Infinity;

	// ⚖️ 3. Evaluar modo táctico
	let mode = botMemory.mode || "Advance";
	/* if (avgEnemyDist < 60 && enemyUnits.length > infUnits.length * 1.3)
		mode = "Fallback";
	else if (avgEnemyDist > 120) mode = "Advance";
	else  */ mode = "Hold";
	botMemory.mode = mode;

	// ⚔️ 4. Tipo de orden y offset
	let orderType = OrderType.Move;
	let lineOffset = 0;
	if (mode === "Advance") {
		orderType = OrderType.FireAndAdvance;
		lineOffset = 100;
	} else if (mode === "Fallback") {
		orderType = OrderType.Fallback;
		lineOffset = -100;
	}

	// 📏 5. Formación en línea hacia el objetivo
	const spacing = 30;
	const half = Math.floor(infUnits.length / 2);
	const orders = [];

	for (let i = 0; i < infUnits.length; i++) {
		const unit = infUnits[i];
		const offset = (i - half) * spacing;

		const targetX =
			lineCenter.x +
			Math.cos(rotationAngle + Math.PI / 2) * offset +
			Math.cos(rotationAngle) * lineOffset;
		const targetY =
			lineCenter.y +
			Math.sin(rotationAngle + Math.PI / 2) * offset +
			Math.sin(rotationAngle) * lineOffset;

		let path = findPathWithCost(unit.position, { x: targetX, y: targetY });
		path = path.slice(2, -2);
		path.push([targetX, targetY]);

		orders.push({
			type: orderType,
			id: unit.id,
			path,
			rotation: normalizeAngle(rotationAngle),
		});
	}

	return { orders, autofireConfigChanges: [] };
}

function getCenter(units) {
	return {
		x: units.reduce((s, u) => s + u.position.x, 0) / units.length,
		y: units.reduce((s, u) => s + u.position.y, 0) / units.length,
	};
}
function getClosestObjective(from, list) {
	return list.reduce((prev, curr) => {
		const dPrev = Math.hypot(
			prev.position.x - from.x,
			prev.position.y - from.y
		);
		const dCurr = Math.hypot(
			curr.position.x - from.x,
			curr.position.y - from.y
		);
		return dCurr < dPrev ? curr : prev;
	});
}

function degToRad(deg) {
	return (deg * Math.PI) / 180;
}

// 🔹 Funciones auxiliares fuera
function normalizeAngle(angle) {
	return ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
}

const tileSize = 16;

function worldToTile(x, y) {
	return { x: Math.floor(x / tileSize), y: Math.floor(y / tileSize) };
}

function tileToWorld(x, y) {
	return { x: x * tileSize + tileSize / 2, y: y * tileSize + tileSize / 2 };
}

function findPathWithCost(startWorld, endWorld, rotationSpeed = 0.25) {
	const start = worldToTile(startWorld.x, startWorld.y);
	const end = worldToTile(endWorld.x, endWorld.y);

	const open = [{ ...start, g: 0, f: 0, parent: null, dir: null }];
	const closed = new Set();
	const key = (x, y) => `${x},${y}`;

	while (open.length > 0) {
		open.sort((a, b) => a.f - b.f);
		const current = open.shift();
		const ck = key(current.x, current.y);
		if (closed.has(ck)) continue;
		closed.add(ck);

		if (current.x === end.x && current.y === end.y) {
			const path = [];
			let c = current;
			while (c) {
				const worldPos = tileToWorld(c.x, c.y);
				path.unshift([worldPos.x, worldPos.y]);
				c = c.parent;
			}
			return path;
		}

		const neighbors = [
			{ x: current.x + 1, y: current.y },
			{ x: current.x - 1, y: current.y },
			{ x: current.x, y: current.y + 1 },
			{ x: current.x, y: current.y - 1 },
			{ x: current.x + 1, y: current.y + 1 },
			{ x: current.x - 1, y: current.y - 1 },
			{ x: current.x + 1, y: current.y - 1 },
			{ x: current.x - 1, y: current.y + 1 },
		];

		for (const n of neighbors) {
			const nk = key(n.x, n.y);
			if (closed.has(nk)) continue;

			const dx = n.x - current.x;
			const dy = n.y - current.y;
			const newDir = Math.atan2(dy, dx);

			let turnCost = 0;
			if (current.dir !== null) {
				const angleDiff = Math.abs(newDir - current.dir);
				turnCost = Math.min(angleDiff, 2 * Math.PI - angleDiff) * rotationSpeed;
			}

			const cost = getTileCost(n.x, n.y);
			const g = current.g + cost + turnCost;
			const h = Math.hypot(end.x - n.x, end.y - n.y);
			const f = g + h;

			open.push({ ...n, g, f, parent: current, dir: newDir });
		}
	}

	return [[endWorld.x, endWorld.y]];
}

function getTileCost(tileX, tileY) {
	if (tileX < 0 || tileX >= gameGlobal.map.terrains.length) return 1;
	if (tileY < 0 || tileY >= gameGlobal.map.terrains[0].length) return 1;

	const terrainCode = gameGlobal.map.terrains[tileX][tileY];
	switch (terrainCode) {
		case 3:
			return 0.8;
		case 0:
		case 7:
			return 1;
		case 1:
		case 13:
			return 1.4;
		case 2:
		case 12:
		case 22:
			return 1.35;
		case 4:
			return 1.7;
		case 5:
		case 6:
		case 14:
			return 10;
		case 9:
		case 10:
		case 19:
		case 20:
			return 1.2;
		default:
			return 1;
	}
}

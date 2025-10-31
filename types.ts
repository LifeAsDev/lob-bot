/**
 * Interface for the ServerGame class
 */
export interface IServerGame {
	// Readonly properties
	readonly id: GameId;
	readonly scenarioName: string;
	readonly dynamicBattleType: DynamicBattleType | null;
	readonly scenarioType: GameScenarioType;
	readonly fogOfWar: boolean;
	readonly ranked: boolean;
	readonly givesRewards: boolean;
	readonly tickCollisions: HashPair<EntityId>;

	// Public properties
	units: Map<EntityId, ServerUnit>;
	turnNumber: number;
	started: boolean;
	finished: boolean;
	endReason: GameEndReason | null;
	playerSetups: PlayerSetup[];
	turnStartedTime: number;
	createdAt: number;
	maxTurn: number;
	map: GameMap;
	spatialGrid: SpatialGrid<ServerUnit>;
	gameDataManager: GameDataManager;
	lastActions: AnyAction[] | null;
	previousState: GameState | null;
	attackingUnits: Set<ServerUnit>;
	pendingShots: Map<ServerUnit, Vector2>;
	pendingMeleeAttacks: Set<PendingMeleeAttackData>;
	vpService: VpService;
	orderManager: OrderManager;
	organizationSystem: OrganizationSystem;
	attackSystem: AttackSystem;
	movementSystem: MovementSystem;
	drawUnlockTurn: number;
	triggerSystem: TriggerSystem;
	clientEvents: GameClientEventDto[] | null;
	clientEventsToSave: Set<Omit<GameClientEventDto, "id">>;
	fogOfWarService: ServerFogOfWarService;

	// Game state methods
	getPlayerTeam(playerNumber?: number): number;
	setupFromState(state: GameState<false> | GameState<true>): void;
	start(): void;
	createUnits(unitDtos?: UnitDtoPartialId[]): ServerUnit[];
	createObjectives(objectiveDtos: ObjectiveDto<false>[]): Objective[];
	getObjectives(): Objective[];
	getObjective(objectiveId: number): Objective | undefined;
	getObjectiveByName(name: string): Objective | undefined;

	// Player management
	isGameFull(): boolean;
	resetTurn(): void;
	hasPlayerPassed(playerNumber: number): boolean;
	passTurn(): void;
	allTurnsPassed(): boolean;
	executeTurn(): void;
	createPlayer(
		userId: number,
		username: string,
		elo: number,
		userTier: UserTier,
		playerNumber?: number
	): Player;
	getNextPlayerNumber(): number;
	addPlayer(...players: Player[]): void;
	addNewPlayer(props: AddNewPlayerProps): Player;
	getPlayer(playerNumber: number): Player | undefined;
	getPlayerByUserId(userId: number): Player | null;

	// Unit management
	addUnit(...units: ServerUnit[]): void;
	addObjective(...objectives: Objective[]): void;
	getState(): GameState;
	getUnits(): ServerUnit[];
	getUnitTypesOf(playerNumber: number): Set<UnitTemplateId>;
	getPlayers(): Player[];
	getUserIds(): number[];
	getFilteredTurnSubmissions(): AnyOrder[];
	submitOrders(playerNumber: number, turnSubmission: TurnSubmission): void;
	getTurnStatus(wsServerTimestamp: number | null): TurnStatus;
	handleTurnStatus(
		turnStatus: TurnStatus,
		options?: Partial<HandleTurnStatusOptions>
	): Promise<void>;
	getIdlePlayerIds(): number[];
	removeUnit(unit: ServerUnit): void;
	removeAllUnits(): void;
	getUnit(id: number): ServerUnit | undefined;
	getUnitByName(name: string): ServerUnit | undefined;
	getClosestUnitOf(position: Vector2, units: ServerUnit[]): ServerUnit | null;
	getUnitCollisions(
		unit: ServerUnit,
		units: ServerUnit[],
		time?: number
	): CollisionResult[];

	// Combat methods
	getShotTrajectory(
		unit: ServerUnit,
		targetPosition: Vector2,
		ignoreEffects?: boolean,
		forAutofire?: boolean
	): any;
	shoot(unit: ServerUnit, targetPosition: Vector2): AnyAction[];
	calculateRangedDamage(
		shooter: ServerUnit,
		target: ServerUnit,
		damageType: DamageType,
		stepStrength: number
	): DamageHit;
	calculateMeleeDamage(
		attacker: ServerUnit,
		defender: ServerUnit,
		side: Direction,
		isCharging: boolean
	): DamageHit | null;
	updateSpatialGrid(units: ServerUnit[]): void;

	// Game flow methods
	checkPlayerDefeat(playerNumber: number): boolean;
	defeatPlayer(playerNumber: number): void;
	defeatPlayerIfExists(playerNumber: number): void;
	getWinnerTeam(): number | null;
	getResult(): GameResult | null;
	countAliveTeams(): number;
	getAlivePlayersOfTeam(team: number): number[];
	getFirstPlayerOfTeam(team: number): number;
	getUnitsOfPlayer(player: number): ServerUnit[];

	// Map and positioning
	isPointOutsideMap(point: Point2): boolean;
	hasActiveUnits(playerNumber: number): boolean;
	hasTurnTimeoutExceeded(wsServerTimestamp: number | null): boolean;
	finish(reason: GameEndReason): void;
	checkGameEnd(): void;
	isTurnLimitExceeded(): boolean;
	isLastTurn(): boolean;
	isUnanimousDraw(): boolean;
	isFirstTurn(): boolean;
	isFastGame(): boolean;
	wasFirstTurn(): boolean;

	// Objectives
	hasObjectives(team: number): boolean;
	hasBigObjectives(team: number): boolean;
	shouldTeamLoseForNoBigObjectives(team: number): boolean;
	getClosestObjective(
		position: Vector2,
		condition: (objective: Objective) => boolean
	): Objective | null;
	getClosestEnemyObjective(position: Vector2, team: number): Objective | null;
	getClosestAllyObjective(position: Vector2, team: number): Objective | null;

	// Fog of War
	calculateFogOfWar(team: number): FogOfWarResult | null;

	// Entity management
	getEntity(entityId: EntityId): ServerUnit | Objective | undefined;
	getArmyComposition(playerNumber: number): UnitCounts;

	// Damage and combat effects
	applyUnitDamageTaken(unit: ServerUnit, collidedWithEnemy: boolean): void;
	recordUnitDamageForPlayer(unit: ServerUnit, damage: number): void;
	getPlayerUnitDamageTaken(playerNumber: number): Record<string, number>;

	// Cache management
	clearTurnCache(): void;
	getMaxPlayers(): number;

	// Unit capabilities
	canUnitShoot(unit: ServerUnit): boolean;

	// Draw system
	offerDraw(playerNumber: number): void;
	withdrawDraw(playerNumber: number): void;

	// Team objectives
	hasTeamObjectives(team: number): boolean;

	// Game data filtering
	getGameData(playerTeam: number, players: PlayerInfo[]): GameData;
	getTeamVictoryPoints(team: number): number;

	// Ammo management
	setPlayerAmmoReserve(playerNumber: number, amount: number): void;
	consumeAmmoFromReserve(playerNumber: number, amount: number): boolean;

	// Cache clearing
	clearTickCache(): void;

	// Game age
	age(): number;
}

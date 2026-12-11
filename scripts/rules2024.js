import { MODULE_ID } from "./main.js";
import { getSetting } from "./settings.js";

const disengagedStatus = () => `${MODULE_ID}-disengaged`;
const HIDE_DC = 15;
const ACTIONS_2024 = {
    help: "systems/dnd5e/icons/svg/action/help.svg",
    influence: "systems/dnd5e/icons/svg/action/influence.svg",
    search: "systems/dnd5e/icons/svg/action/search.svg",
    study: "systems/dnd5e/icons/svg/action/study.svg",
    utilize: "systems/dnd5e/icons/svg/action/utilize.svg",
};

export const ECHItems2024 = {};

export function isRules2024() {
    return getSetting("rules2024");
}

export function register2024Items() {
    for (const [key, img] of Object.entries(ACTIONS_2024)) {
        const name = game.i18n.localize(`${MODULE_ID}.items.${key}.name`);
        ECHItems2024[name] = {
            name,
            type: "feat",
            img,
            system: {
                description: {
                    value: game.i18n.localize(`${MODULE_ID}.items.${key}.desc`),
                    chat: "",
                },
                activation: {
                    type: "action",
                    cost: 1,
                    condition: "",
                },
            },
            flags: {
                [MODULE_ID]: { action: key },
            },
        };
    }
}

export function registerRules2024Hooks() {
    Hooks.on("dnd5e.rollAttack", (rolls, { subject }) => breakHide(subject?.actor));
    Hooks.on("dnd5e.postUseActivity", (activity) => {
        const item = activity.item;
        if (item?.type === "spell" && item.system.properties?.has("vocal")) breakHide(activity.actor);
    });
    Hooks.on("combatTurnChange", (combat, previous) => {
        const actor = combat.combatants.get(previous?.combatantId)?.actor;
        if (actor) removeDisengaged(actor);
    });
    Hooks.on("deleteCombat", (combat) => {
        for (const combatant of combat.combatants) {
            if (combatant.actor) removeDisengaged(combatant.actor);
        }
    });
}

export async function rollHide(actor, event) {
    const rolls = await actor.rollSkill({ skill: "ste", event });
    const total = rolls?.[0]?.total;
    if (total === undefined) return false;
    if (total >= HIDE_DC && !actor.statuses.has("invisible")) {
        const effect = await ActiveEffect.implementation.fromStatusEffect("invisible");
        effect.updateSource({ [`flags.${MODULE_ID}.fromHide`]: true });
        await ActiveEffect.implementation.create(effect.toObject(), { parent: actor, keepId: true });
    }
    return true;
}

export async function applyDisengaged(actor, img) {
    if (actor.statuses.has(disengagedStatus())) return;
    await ActiveEffect.implementation.create(
        {
            name: game.i18n.localize(`${MODULE_ID}.effects.disengaged`),
            img,
            statuses: [disengagedStatus()],
            showIcon: CONST.ACTIVE_EFFECT_SHOW_ICON.ALWAYS,
        },
        { parent: actor },
    );
}

async function breakHide(actor) {
    if (!actor?.isOwner || actor.getFlag(MODULE_ID, "stayHidden")) return;
    const ids = actor.effects.filter((effect) => effect.getFlag(MODULE_ID, "fromHide")).map((effect) => effect.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
}

async function removeDisengaged(actor) {
    if (!isExecutor(actor)) return;
    const ids = actor.effects.filter((effect) => effect.statuses.has(disengagedStatus())).map((effect) => effect.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
}

function isExecutor(actor) {
    const activeGM = game.users.activeGM;
    if (activeGM) return activeGM.isSelf;
    return game.users.find((user) => user.active && actor.testUserPermission(user, "OWNER"))?.isSelf ?? false;
}

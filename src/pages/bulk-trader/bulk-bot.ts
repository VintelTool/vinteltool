// @ts-nocheck — vendored bot code with known upstream type gaps; see AGENTS.md
import { botName, buildBotXml, DEFAULT_SETTINGS } from '@/components/ai-scanner/scanner-core';
import { DBOT_TABS } from '@/constants/bot-contents';

// What the Launch Bot button needs to know about the chosen signal.
export type TBotPlan = {
    prediction?: number; // digit for Over/Under
    side: 'a' | 'b'; // a = Even / Over, b = Odd / Under
    symbol: string;
    type_key: 'even_odd' | 'over_under';
};

// Bot settings other than market, trade type, prediction, stake and duration are the scanner's defaults.
export const botSettings = (stake: number) => ({ ...DEFAULT_SETTINGS, stake: stake >= 0.35 ? stake : DEFAULT_SETTINGS.stake });

const candidateFor = (plan: TBotPlan) => {
    if (plan.type_key === 'even_odd') {
        return plan.side === 'a'
            ? { family: 'evenodd', label: 'Even', theory: 0.5, type: 'DIGITEVEN' }
            : { family: 'evenodd', label: 'Odd', theory: 0.5, type: 'DIGITODD' };
    }
    return plan.side === 'a'
        ? { barrier: plan.prediction, family: 'over', label: `Over ${plan.prediction}`, theory: 0, type: 'DIGITOVER' }
        : { barrier: plan.prediction, family: 'under', label: `Under ${plan.prediction}`, theory: 0, type: 'DIGITUNDER' };
};

const waitFor = async (test: () => boolean, timeout = 10000) => {
    const started = Date.now();
    while (Date.now() - started < timeout) {
        if (test()) return true;
        await new Promise(resolve => setTimeout(resolve, 250));
    }
    return false;
};

type TStores = { blockly_store: any; dashboard: any; load_modal: any; run_panel: any };

/**
 * Builds the bot, opens it in Bot Builder, waits until it has really loaded,
 * then presses the normal Run button. Throws if something does not load in time.
 */
export const launchBot = async ({
    duration,
    market,
    plan,
    stake,
    stores,
}: {
    duration: number;
    market: { name: string; symbol: string };
    plan: TBotPlan;
    stake: number;
    stores: TStores;
}) => {
    const { blockly_store, dashboard, load_modal, run_panel } = stores;
    const result = {
        candidate: candidateFor(plan),
        family: candidateFor(plan).family,
        name: market.name,
        rate: 0,
        recent_rate: 0,
        score: 0,
        symbol: plan.symbol,
    };
    const xml = buildBotXml(result, botSettings(stake)).replace(
        /(<value name="DURATION"><shadow[^>]*><field name="NUM">)\d+/,
        `$1${duration || 1}`
    );
    load_modal.setPendingFreeBot({ name: botName(result), xml });
    dashboard.setActiveTab(DBOT_TABS.BOT_BUILDER);

    if (!(await waitFor(() => !blockly_store.is_loading))) throw new Error('Bot Builder is still loading.');
    await load_modal.loadPendingFreeBot();
    const is_loaded = await waitFor(
        () =>
            window.Blockly?.derivWorkspace
                ?.getAllBlocks?.(false)
                .find(block => block.type === 'trade_definition_market')
                ?.getFieldValue('SYMBOL_LIST') === plan.symbol
    );
    if (!is_loaded) throw new Error('The bot did not finish loading.');
    await new Promise(resolve => setTimeout(resolve, 500));
    await run_panel.onRunButtonClick();
};
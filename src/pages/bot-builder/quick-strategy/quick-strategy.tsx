import React from 'react';
import { observer } from 'mobx-react-lite';
import { load } from '@/external/bot-skeleton';
import { save_types } from '@/external/bot-skeleton/constants/save-type';
import { useStore } from '@/hooks/useStore';
import MobileFullPageModal from '@/components/shared_ui/mobile-full-page-modal';
import Modal from '@/components/shared_ui/modal';
import { useDevice } from '@deriv-com/ui';

export const MARKETS = [
    ...['10', '25', '50', '75', '100'].map(v => [`R_${v}`, `Volatility ${v}`]),
    ...['10', '15', '25', '30', '50', '75', '90', '100'].map(v => [`1HZ${v}V`, `Volatility ${v} (1s)`]),
];

export const TYPES = {
    evenodd: {
        label: 'Even/Odd',
        cat: 'digits',
        sides: [
            ['DIGITEVEN', 'Even'],
            ['DIGITODD', 'Odd'],
        ],
    },
    overunder: {
        label: 'Over/Under',
        cat: 'digits',
        sides: [
            ['DIGITOVER', 'Over'],
            ['DIGITUNDER', 'Under'],
        ],
    },
    matchesdiffers: {
        label: 'Matches/Differs',
        cat: 'digits',
        sides: [
            ['DIGITMATCH', 'Matches'],
            ['DIGITDIFF', 'Differs'],
        ],
    },
    callput: {
        label: 'Rise/Fall',
        cat: 'callput',
        sides: [
            ['CALL', 'Rise'],
            ['PUT', 'Fall'],
        ],
    },
};
export const CONDITIONS = ['even', 'odd', 'over', 'under', 'rising', 'falling'];

export type TRule = { count: number; is: string; digit: number; buy: string };
export type TBot = {
    symbol: string;
    type: keyof typeof TYPES;
    side: string;
    prediction: number;
    ticks: number;
    stake: number;
    take_profit: number;
    stop_loss: number;
    martingale: boolean;
    multiplier: number;
    recovery: boolean;
    recovery_side: string;
    recovery_prediction: number;
    analysis: boolean;
    rules: TRule[];
};

const field = (name: string, v: string | number) => `<field name="${name}">${v}</field>`;
const value = (name: string, block: string) => `<value name="${name}">${block}</value>`;
const statement = (name: string, block: string) => `<statement name="${name}">${block}</statement>`;
const block = (type: string, body = '') => `<block type="${type}">${body}</block>`;
const chain = (blocks: string[]) =>
    blocks.reduceRight((next, b) => (next ? b.replace(/<\/block>$/, `<next>${next}</next></block>`) : b), '');

const num = (n: number) => block('math_number', field('NUM', n));
const bool = (b: boolean) => block('logic_boolean', field('BOOL', b ? 'TRUE' : 'FALSE'));
const get = (name: string) => block('variables_get', `<field name="VAR" id="${name}">${name}</field>`);
const set = (name: string, v: string) =>
    block('variables_set', `<field name="VAR" id="${name}">${name}</field>${value('VALUE', v)}`);
const compare = (op: string, a: string, b: string) =>
    block('logic_compare', field('OP', op) + value('A', a) + value('B', b));
const and = (a: string, b: string) => block('logic_operation', field('OP', 'AND') + value('A', a) + value('B', b));
const math = (op: string, a: string, b: string) =>
    block('math_arithmetic', field('OP', op) + value('A', a) + value('B', b));
const purchase = (contract: string) => block('purchase', field('PURCHASE_LIST', contract));

const ifElse = (branches: [string, string][], otherwise = '') =>
    block(
        'controls_if',
        `<mutation elseif="${branches.length - 1}" else="${otherwise ? 1 : 0}"></mutation>` +
            branches.map(([test, then], i) => value(`IF${i}`, test) + statement(`DO${i}`, then)).join('') +
            (otherwise ? statement('ELSE', otherwise) : '')
    );

// nth item counted from the end of the live digit or price list (1 = newest)
const nth = (source: string, n: number) =>
    block(
        'lists_getIndex',
        `<mutation statement="false" at="true"></mutation>${field('MODE', 'GET')}${field('WHERE', 'FROM_END')}` +
            value('VALUE', block(source)) +
            value('AT', num(n))
    );

const check = ({ is, digit }: TRule, n: number) => {
    if (is === 'even' || is === 'odd')
        return block(
            'math_number_property',
            `<mutation divisor_input="false"></mutation>${field('PROPERTY', is.toUpperCase())}` +
                value('NUMBER_TO_CHECK', nth('lastDigitList', n))
        );
    if (is === 'over' || is === 'under')
        return compare(is === 'over' ? 'GT' : 'LT', nth('lastDigitList', n), num(digit));
    return compare(is === 'rising' ? 'GT' : 'LT', nth('ticks', n), nth('ticks', n + 1));
};

const condition = (rule: TRule) => Array.from({ length: rule.count }, (_, i) => check(rule, i + 1)).reduce(and);

export const validate = (bot: TBot) => {
    if (!(bot.stake >= 0.35)) return 'Minimum stake is 0.35';
    if (!(bot.take_profit > 0 && bot.stop_loss > 0)) return 'Take profit and stop loss must be above 0';
    if (bot.martingale && !(bot.multiplier >= 1)) return 'Multiplier must be 1 or more';
    if (!(Number.isInteger(bot.ticks) && bot.ticks >= 1 && bot.ticks <= 10)) return 'Ticks must be 1 to 10';
    const bad = (side: string, p: number) =>
        !(Number.isInteger(p) && p >= 0 && p <= 9) ||
        (side === 'DIGITOVER' && p === 9) ||
        (side === 'DIGITUNDER' && p === 0);
    if (bot.type === 'overunder' || bot.type === 'matchesdiffers') {
        const sides = bot.analysis ? bot.rules.map(r => r.buy) : [bot.side];
        if (sides.some(s => bad(s, bot.prediction))) return 'Check the prediction digit';
        if (bot.recovery && bad(bot.recovery_side, bot.recovery_prediction)) return 'Check the recovery digit';
    }
    if (bot.analysis && !bot.rules.length) return 'Add an IF row';
    if (bot.analysis && bot.rules.some(r => !(Number.isInteger(r.count) && r.count >= 1 && r.count <= 10)))
        return 'IF rows need 1 to 10 digits';
    return '';
};

export const buildXml = (bot: TBot) => {
    const { cat } = TYPES[bot.type];
    const predicts = bot.type === 'overunder' || bot.type === 'matchesdiffers';
    const names = ['Stake', 'Initial stake', 'Total profit', 'Prediction', 'Recovering'];
    const locked = (type: string, body: string) =>
        `<block type="${type}" deletable="false" movable="false">${body}</block>`;

    const definition = chain([
        locked(
            'trade_definition_market',
            field('MARKET_LIST', 'synthetic_index') +
                field('SUBMARKET_LIST', 'random_index') +
                field('SYMBOL_LIST', bot.symbol)
        ),
        locked('trade_definition_tradetype', field('TRADETYPECAT_LIST', cat) + field('TRADETYPE_LIST', bot.type)),
        locked('trade_definition_contracttype', field('TYPE_LIST', 'both')),
        locked('trade_definition_candleinterval', field('CANDLEINTERVAL_LIST', 60)),
        locked('trade_definition_restartbuysell', field('TIME_MACHINE_ENABLED', 'FALSE')),
        locked('trade_definition_restartonerror', field('RESTARTONERROR', 'TRUE')),
    ]);

    const options = block(
        'trade_definition_tradeoptions',
        `<mutation has_first_barrier="false" has_second_barrier="false" has_prediction="${predicts}"></mutation>` +
            field('DURATIONTYPE_LIST', 't') +
            value('DURATION', num(bot.ticks)) +
            value('AMOUNT', get('Stake')) +
            (predicts ? value('PREDICTION', get('Prediction')) : '')
    );

    const init = chain([
        set('Initial stake', num(bot.stake)),
        set('Stake', num(bot.stake)),
        set('Total profit', num(0)),
        set('Prediction', num(bot.prediction)),
        set('Recovering', bool(false)),
    ]);

    const normal = bot.analysis ? ifElse(bot.rules.map(r => [condition(r), purchase(r.buy)])) : purchase(bot.side);
    const before = bot.recovery ? ifElse([[get('Recovering'), purchase(bot.recovery_side)]], normal) : normal;

    const won = chain([
        set('Stake', get('Initial stake')),
        set('Prediction', num(bot.prediction)),
        set('Recovering', bool(false)),
    ]);
    const lost = chain([
        set('Stake', bot.martingale ? math('MULTIPLY', get('Stake'), num(bot.multiplier)) : get('Stake')),
        set('Prediction', num(bot.recovery ? bot.recovery_prediction : bot.prediction)),
        set('Recovering', bool(bot.recovery)),
    ]);
    const after = chain([
        set('Total profit', math('ADD', get('Total profit'), block('read_details', field('DETAIL_INDEX', 4)))),
        ifElse([[block('contract_check_result', field('CHECK_RESULT', 'win')), won]], lost),
        ifElse([
            [
                and(
                    compare('LT', get('Total profit'), num(bot.take_profit)),
                    compare('GT', get('Total profit'), num(-bot.stop_loss))
                ),
                block('trade_again'),
            ],
        ]),
    ]);

    return (
        '<xml xmlns="http://www.w3.org/1999/xhtml" is_dbot="true" collection="false">' +
        `<variables>${names.map(n => `<variable id="${n}">${n}</variable>`).join('')}</variables>` +
        `<block type="trade_definition" x="0" y="0">${statement('TRADE_OPTIONS', definition)}${statement('INITIALIZATION', init)}${statement('SUBMARKET', options)}</block>` +
        `<block type="before_purchase" x="0" y="900">${statement('BEFOREPURCHASE_STACK', before)}</block>` +
        `<block type="after_purchase" x="700" y="0">${statement('AFTERPURCHASE_STACK', after)}</block>` +
        '</xml>'
    );
};

const CSS = `
.quick-builder {
  display: flex;
  flex-direction: column;
  height: min(80rem, 85vh);
  width: 100%;
  color: var(--text-general);
  background: var(--general-main-1);
  font-size: 1.4rem;
}
.quick-builder header,
.quick-builder footer {
  padding: 1.2rem 1.6rem;
}
.quick-builder header {
  display: flex;
  justify-content: space-between;
}
.quick-builder .quick-builder__body {
  flex: 1;
  overflow-y: auto;
  padding: 0 1.6rem;
}
.quick-builder h3 {
  margin: 1.6rem 0 0.8rem;
  padding: 0.8rem 1.2rem;
  border-radius: 0.6rem;
  background: #15294a;
  color: #fff;
}
.quick-builder label {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0 1.6rem 1rem 0;
}
.quick-builder select,
.quick-builder input[type=number],
.quick-builder button {
  font: inherit;
  min-height: 3.6rem;
  border: 1px solid var(--border-normal);
  border-radius: 0.6rem;
  background: var(--general-main-1);
  color: inherit;
  padding: 0 0.8rem;
}
.quick-builder input[type=number] {
  width: 8rem;
}
.quick-builder .quick-builder__rule {
  border-left: 3px solid #0f9fa6;
  padding: 0.8rem 0 0 1rem;
  margin-bottom: 1rem;
}
.quick-builder button.quick-builder__load {
  width: 100%;
  background: #0f9fa6;
  color: #fff;
  font-weight: bold;
}
.quick-builder h3.quick-builder__bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.quick-builder h3.quick-builder__bar label {
  margin: 0;
}
@media (max-width: 600px) {
    .quick-builder { height: 100%; }
}
`;

const DEFAULT: TBot = {
    symbol: 'R_10',
    type: 'evenodd',
    side: 'DIGITEVEN',
    prediction: 5,
    ticks: 1,
    stake: 1,
    take_profit: 10,
    stop_loss: 30,
    martingale: true,
    multiplier: 2,
    recovery: false,
    recovery_side: 'DIGITODD',
    recovery_prediction: 5,
    analysis: false,
    rules: [{ count: 3, is: 'even', digit: 5, buy: 'DIGITODD' }],
};
const KEY = 'quick-bot';

const saved = (): TBot => {
    try {
        return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    } catch {
        return DEFAULT;
    }
};

const Select = ({
    value,
    options,
    onChange,
}: {
    value: string;
    options: string[][];
    onChange: (v: string) => void;
}) => (
    <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, text]) => (
            <option key={v} value={v}>
                {text}
            </option>
        ))}
    </select>
);
const Num = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => (
    <input
        type='number'
        step='any'
        value={Number.isNaN(value) ? '' : value}
        onChange={e => onChange(e.target.valueAsNumber)}
    />
);

const QuickBuilder = observer(({ onClose }: { onClose: () => void }) => {
    const { quick_strategy, run_panel } = useStore();
    const [bot, setBot] = React.useState<TBot>(saved);
    const [error, setError] = React.useState('');
    const update = (patch: Partial<TBot>) => setBot(current => ({ ...current, ...patch }));
    const updateRule = (i: number, patch: Partial<TRule>) =>
        update({ rules: bot.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

    const { sides } = TYPES[bot.type];
    const predicts = bot.type === 'overunder' || bot.type === 'matchesdiffers';

    const changeType = (type: string) => {
        const next = TYPES[type as TBot['type']].sides;
        update({
            type: type as TBot['type'],
            side: next[0][0],
            recovery_side: next[1][0],
            rules: bot.rules.map(r => ({ ...r, buy: next[0][0] })),
        });
    };

    const onLoad = async () => {
        const message = validate(bot);
        setError(message);
        if (message) return;
        try {
            localStorage.setItem(KEY, JSON.stringify(bot));
        } catch {
            // settings are not remembered when storage is blocked
        }
        onClose();
        await load({
            block_string: buildXml(bot),
            file_name: 'Quick Bot',
            workspace: window.Blockly.derivWorkspace,
            from: save_types.UNSAVED,
            drop_event: null,
            strategy_id: null,
            showIncompatibleStrategyDialog: null,
        });
    };

    const toggle = (label: string, key: 'martingale' | 'recovery' | 'analysis') => (
        <label>
            <input type='checkbox' checked={bot[key]} onChange={e => update({ [key]: e.target.checked })} /> {label}
        </label>
    );

    return (
        <div className='quick-builder'>
            <style>{CSS}</style>
            <header>
                <strong>Quick Bot Builder</strong>
                <button type='button' aria-label='Close' onClick={onClose}>
                    ✕
                </button>
            </header>
            <div className='quick-builder__body'>
                <h3>Trade parameters</h3>
                <label>
                    Market <Select value={bot.symbol} options={MARKETS} onChange={symbol => update({ symbol })} />
                </label>
                <label>
                    Trade type{' '}
                    <Select
                        value={bot.type}
                        options={Object.entries(TYPES).map(([k, t]) => [k, t.label])}
                        onChange={changeType}
                    />
                </label>
                {predicts && (
                    <label>
                        Digit <Num value={bot.prediction} onChange={prediction => update({ prediction })} />
                    </label>
                )}
                {toggle('Recovery mode', 'recovery')}
                {bot.recovery && (
                    <div>
                        <label>
                            After loss{' '}
                            <Select
                                value={bot.recovery_side}
                                options={sides}
                                onChange={recovery_side => update({ recovery_side })}
                            />
                        </label>
                        {predicts && (
                            <label>
                                Digit{' '}
                                <Num
                                    value={bot.recovery_prediction}
                                    onChange={recovery_prediction => update({ recovery_prediction })}
                                />
                            </label>
                        )}
                    </div>
                )}

                <h3>Bot parameters</h3>
                <label>
                    Stake <Num value={bot.stake} onChange={stake => update({ stake })} />
                </label>
                <label>
                    Take profit <Num value={bot.take_profit} onChange={take_profit => update({ take_profit })} />
                </label>
                <label>
                    Stop loss <Num value={bot.stop_loss} onChange={stop_loss => update({ stop_loss })} />
                </label>
                <label>
                    Ticks <Num value={bot.ticks} onChange={ticks => update({ ticks })} />
                </label>
                {toggle('Martingale', 'martingale')}
                {bot.martingale && (
                    <label>
                        × <Num value={bot.multiplier} onChange={multiplier => update({ multiplier })} />
                    </label>
                )}

                <h3 className='quick-builder__bar'>
                    Initial purchase
                    {toggle('Enable analysis', 'analysis')}
                </h3>
                {!bot.analysis && (
                    <label>
                        Purchase <Select value={bot.side} options={sides} onChange={side => update({ side })} />
                    </label>
                )}
                {bot.analysis &&
                    bot.rules.map((rule, i) => (
                        <div className='quick-builder__rule' key={i}>
                            <label>
                                If last <Num value={rule.count} onChange={count => updateRule(i, { count })} />
                            </label>
                            <label>
                                are{' '}
                                <Select
                                    value={rule.is}
                                    options={CONDITIONS.map(c => [c, c])}
                                    onChange={is => updateRule(i, { is })}
                                />
                            </label>
                            {(rule.is === 'over' || rule.is === 'under') && (
                                <Num value={rule.digit} onChange={digit => updateRule(i, { digit })} />
                            )}
                            <label>
                                buy <Select value={rule.buy} options={sides} onChange={buy => updateRule(i, { buy })} />
                            </label>
                            <button
                                type='button'
                                aria-label='Remove row'
                                onClick={() => update({ rules: bot.rules.filter((_, j) => j !== i) })}
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                {bot.analysis && (
                    <button
                        type='button'
                        onClick={() => update({ rules: [...bot.rules, { ...DEFAULT.rules[0], buy: sides[0][0] }] })}
                    >
                        + Add IF row
                    </button>
                )}
            </div>
            <footer>
                {error && <p role='alert'>{error}</p>}
                <button type='button' className='quick-builder__load' disabled={run_panel.is_running} onClick={onLoad}>
                    {run_panel.is_running ? 'Stop the bot to load' : 'Load'}
                </button>
            </footer>
        </div>
    );
});

const QuickStrategy = observer(() => {
    const { quick_strategy } = useStore();
    const { isDesktop } = useDevice();
    const { is_open, setFormVisibility } = quick_strategy;
    const close = () => setFormVisibility(false);

    return isDesktop ? (
        <Modal className='modal--strategy' is_open={is_open} width='60rem'>
            <QuickBuilder onClose={close} />
        </Modal>
    ) : (
        <MobileFullPageModal
            is_modal_open={is_open}
            className='quick-strategy__wrapper'
            header='Quick Bot Builder'
            onClickClose={close}
            height_offset='8rem'
        >
            <QuickBuilder onClose={close} />
        </MobileFullPageModal>
    );
});

export default QuickStrategy;
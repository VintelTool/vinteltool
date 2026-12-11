import digitPercentBotXml from './bots/digit-percent-bot.xml';
import digitStreakBotXml from './bots/digit-streak-bot.xml';
import evenBotXml from './bots/even-bot.xml';
import evenOddSwitchXml from './bots/even-odd-switch.xml';
import oddBotXml from './bots/odd-bot.xml';
import over1Under8Xml from './bots/over-1-under-8.xml';
import over2Under7Xml from './bots/over-2-under-7.xml';
import over3Under6Xml from './bots/over-3-under-6.xml';
import over4Under5Xml from './bots/over-4-under-5.xml';
import vintelOv1EvenRecoveryXml from './bots/vintel-ov1-even-recovery.xml';
import vintelOv1RecoveryEvenXml from './bots/vintel-ov-1-recovery-even.xml';
import vintelOv1RecoveryEvenRecoveryXml from './bots/vintel-ov-1-recovery-even-recovery.xml';

export type TFreeBot = {
    id: string;
    name: string;
    xml: string;
};

export const FREE_BOTS: TFreeBot[] = [
    { id: 'vintel-ov1-even-recovery', name: 'Vintel Ov1-Even recovery', xml: vintelOv1EvenRecoveryXml },
    {
        id: 'vintel-ov-1-recovery-even-recovery',
        name: 'Vintel Ov 1 Recovery Even - Recovery',
        xml: vintelOv1RecoveryEvenRecoveryXml,
    },
    { id: 'vintel-ov-1-recovery-even', name: 'Vintel Ov 1 Recovery Even', xml: vintelOv1RecoveryEvenXml },
    { id: 'digit-percent-bot', name: 'Digit Percent Bot', xml: digitPercentBotXml },
    { id: 'over-3-under-6', name: 'Over 3 Under 6', xml: over3Under6Xml },
    { id: 'even-bot', name: 'Even Bot', xml: evenBotXml },
    { id: 'odd-bot', name: 'Odd Bot', xml: oddBotXml },
    { id: 'even-odd-switch', name: 'Even Odd Switch', xml: evenOddSwitchXml },
    { id: 'over-2-under-7', name: 'Over 2 Under 7', xml: over2Under7Xml },
    { id: 'over-1-under-8', name: 'Over 1 Under 8', xml: over1Under8Xml },
    { id: 'over-4-under-5', name: 'Over 4 Under 5', xml: over4Under5Xml },
    { id: 'digit-streak-bot', name: 'Digit Streak Bot', xml: digitStreakBotXml },
];

import digitPercentBotXml from './bots/digit-percent-bot.xml';
import digitStreakBotXml from './bots/digit-streak-bot.xml';
import evenBotXml from './bots/even-bot.xml';
import evenOddSwitchXml from './bots/even-odd-switch.xml';
import oddBotXml from './bots/odd-bot.xml';
import over1Under8Xml from './bots/over-1-under-8.xml';
import over2Under7Xml from './bots/over-2-under-7.xml';
import over3Under6Xml from './bots/over-3-under-6.xml';
import over4Under5Xml from './bots/over-4-under-5.xml';
import vintelOv1Under4RecoveryXml from './bots/vintel-ov1-under4-recovery.xml';
import vintelOv1Over4RecoveryXml from './bots/vintel-ov1-over4-recovery.xml';

export type TFreeBot = {
    id: string;
    name: string;
    xml: string;
    previewOnly?: boolean;
    featured?: boolean;
};

export const FREE_BOTS: TFreeBot[] = [
    { id: 'ov1-under4-recovery', name: 'Vintel Ov1-Under4 recovery', xml: vintelOv1Under4RecoveryXml, featured: true },
    { id: 'ov1-over4-recovery', name: 'Vintel Ov1-Over4 recovery', xml: vintelOv1Over4RecoveryXml, featured: true },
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

import React from 'react';
import { observer } from 'mobx-react-lite';
import { LucideIcon } from '@/components/icons/vintel-tool-icons';
import Button from '@/components/shared_ui/button';
import Text from '@/components/shared_ui/text';
import { DBOT_TABS } from '@/constants/bot-contents';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';
import { FREE_BOTS } from './free-bots-data';
import './free-bots.scss';

const FreeBots = observer(() => {
    const { dashboard, load_modal, blockly_store } = useStore();

    const loadFreeBot = (bot: (typeof FREE_BOTS)[number]) => {
        load_modal.setPendingFreeBot(bot);
        dashboard.setActiveTab(DBOT_TABS.BOT_BUILDER);
        if (!blockly_store.is_loading) {
            void load_modal.loadPendingFreeBot();
        }
    };

    return (
        <div className='free-bots'>
            <div className='free-bots__grid'>
                {FREE_BOTS.map(bot => (
                    <article
                        className={`free-bots__card${bot.featured ? ' free-bots__card--featured' : ''}`}
                        key={bot.id}
                    >
                        <span className='free-bots__ribbon' aria-hidden='true'>
                            FREE
                        </span>
                        <div className='free-bots__card-top'>
                            <span className={`free-bots__tag${bot.featured ? ' free-bots__tag--premium' : ''}`}>
                                {bot.featured ? localize('PREMIUM') : localize('Free')}
                            </span>
                        </div>
                        <Text
                            as='h2'
                            className='free-bots__name'
                            color='prominent'
                            size='xs'
                            weight='bold'
                            align='left'
                        >
                            {bot.name}
                        </Text>
                        <Button
                            className={`free-bots__load-button${bot.featured ? ' free-bots__load-button--premium' : ''}`}
                            icon={<LucideIcon name='download' height='22px' width='22px' />}
                            onClick={() => loadFreeBot(bot)}
                            disabled={!!bot.previewOnly}
                            large
                            primary
                            text={bot.previewOnly ? localize('Preview only') : localize('Load bot')}
                            type='button'
                        />
                    </article>
                ))}
            </div>
        </div>
    );
});

export default FreeBots;

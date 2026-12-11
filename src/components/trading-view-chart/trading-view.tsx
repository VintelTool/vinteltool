const TradingViewComponent = () => {
    return (
        <iframe
            id='trading-view-iframe'
            title='Trading View chart'
            style={{ display: 'block', width: '100%', height: '100%', border: 0, backgroundColor: 'white' }}
            src='https://charts.deriv.com/deriv?hide-signup=true'
        />
    );
};

export default TradingViewComponent;

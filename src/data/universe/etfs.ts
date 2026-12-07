/**
 * Top ETFs: broad market, factors, sectors, bonds, commodities and regions (US-listed),
 * plus popular UK-listed (".L") ETFs. Edit freely. Format: "SYMBOL|Name|Asset class".
 */
// prettier-ignore
export const TOP_ETFS: string[] = [
  // US broad market
  "SPY|SPDR S&P 500|US equity", "VOO|Vanguard S&P 500|US equity", "IVV|iShares Core S&P 500|US equity",
  "VTI|Vanguard Total Stock Market|US equity", "QQQ|Invesco QQQ (Nasdaq 100)|US equity", "DIA|SPDR Dow Jones|US equity",
  "IWM|iShares Russell 2000|US equity", "RSP|Invesco S&P 500 Equal Weight|US equity",
  "MDY|SPDR S&P MidCap 400|US equity", "IJH|iShares Core S&P Mid-Cap|US equity", "IJR|iShares Core S&P Small-Cap|US equity",
  // Factors / style
  "VUG|Vanguard Growth|US equity", "VTV|Vanguard Value|US equity", "SCHD|Schwab US Dividend Equity|US equity",
  "VIG|Vanguard Dividend Appreciation|US equity", "QUAL|iShares MSCI USA Quality|US equity",
  "MTUM|iShares MSCI USA Momentum|US equity", "USMV|iShares MSCI USA Min Vol|US equity",
  // Sectors & themes
  "XLK|Technology Select Sector|Sector", "XLC|Communication Services Select|Sector", "XLY|Consumer Discretionary Select|Sector",
  "XLF|Financial Select Sector|Sector", "XLI|Industrial Select Sector|Sector", "XLE|Energy Select Sector|Sector",
  "XLB|Materials Select Sector|Sector", "XLV|Health Care Select Sector|Sector", "XLP|Consumer Staples Select|Sector",
  "XLU|Utilities Select Sector|Sector", "XLRE|Real Estate Select Sector|Sector",
  "SMH|VanEck Semiconductor|Sector", "SOXX|iShares Semiconductor|Sector", "XBI|SPDR S&P Biotech|Sector",
  "IBB|iShares Biotechnology|Sector", "KRE|SPDR S&P Regional Banking|Sector", "ITA|iShares US Aerospace & Defense|Sector",
  "VNQ|Vanguard Real Estate|Sector", "ARKK|ARK Innovation|Sector",
  // Bonds
  "AGG|iShares Core US Aggregate Bond|Bonds", "BND|Vanguard Total Bond Market|Bonds", "TLT|iShares 20+ Year Treasury|Bonds",
  "IEF|iShares 7-10 Year Treasury|Bonds", "SHY|iShares 1-3 Year Treasury|Bonds", "LQD|iShares Investment Grade Corporate|Bonds",
  "HYG|iShares High Yield Corporate|Bonds", "TIP|iShares TIPS Bond|Bonds",
  // Commodities
  "GLD|SPDR Gold Shares|Commodities", "SLV|iShares Silver Trust|Commodities", "USO|United States Oil Fund|Commodities",
  "DBC|Invesco DB Commodity Index|Commodities", "GDX|VanEck Gold Miners|Commodities",
  // International / regions
  "VEA|Vanguard FTSE Developed Markets|International equity", "VWO|Vanguard FTSE Emerging Markets|International equity",
  "VXUS|Vanguard Total International Stock|International equity", "EFA|iShares MSCI EAFE|International equity",
  "IEFA|iShares Core MSCI EAFE|International equity", "IEMG|iShares Core MSCI Emerging Markets|International equity",
  "EEM|iShares MSCI Emerging Markets|International equity", "VGK|Vanguard FTSE Europe|International equity",
  "EWU|iShares MSCI United Kingdom|International equity", "EWG|iShares MSCI Germany|International equity",
  "EWJ|iShares MSCI Japan|International equity", "FXI|iShares China Large-Cap|International equity",
  "INDA|iShares MSCI India|International equity", "EWZ|iShares MSCI Brazil|International equity",
  // UK-listed
  "VUSA.L|Vanguard S&P 500 UCITS (GBP)|US equity", "CSP1.L|iShares Core S&P 500 UCITS|US equity",
  "EQQQ.L|Invesco EQQQ Nasdaq-100 UCITS|US equity", "VWRL.L|Vanguard FTSE All-World UCITS|Global equity",
  "ISF.L|iShares Core FTSE 100 UCITS|UK equity", "VUKE.L|Vanguard FTSE 100 UCITS|UK equity",
  "VMID.L|Vanguard FTSE 250 UCITS|UK equity", "SGLN.L|iShares Physical Gold|Commodities",
  "IGLT.L|iShares Core UK Gilts UCITS|Bonds",
];

require('dotenv').config();

module.exports = {

  rpcUrl: process.env.RPC_URL || "https://devnet.helius-rpc.com/?api-key=your-api-key", 
  walletPrivateKey: process.env.WALLET_PRIVATE_KEY || "",
  network: process.env.NETWORK || "devnet",
  initialBuyAmountSOL:process.env.INITAL_BUY_AMOUNT,
  slippage: process.env.SLIPPAGE,
  name:process.env.NAME,
  symbol:process.env.SYMBOL,
  imageUri:process.env.IMAGE_URI,
  externalUrl:process.env.EXTERNAL_URL,
  description:process.env.DESCRIPTION,
  buyAmountSol:process.env.BUY_AMOUNT_SOL,
  sellAmountToken:process.env.SELL_AMOUNT_TOKEN

};


console.log(this.walletPrivateKey);
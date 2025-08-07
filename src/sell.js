const { PumpSdk, getBuyTokenAmountFromSolAmount, getSellSolAmountFromTokenAmount } = require('@pump-fun/pump-sdk');
const { Keypair, Connection, PublicKey, Transaction, sendAndConfirmTransaction } = require('@solana/web3.js');
const fs = require('fs');
const BN = require('bn.js');
const bs58 = require('bs58');
const config = require('../config/config');



async function sellTokens() {
  try {

    console.log('💸 Performing sell tx...');
    
    const connection = new Connection(config.rpcUrl,"confirmed");
    const secretKey = bs58.decode(config.walletPrivateKey);
    const wallet = Keypair.fromSecretKey(secretKey);
    const sellAmountSol = config.sellAmountSol;
    const creator = wallet.publicKey;
    const launchdata = JSON.parse(fs.readFileSync("./token-launch-info.json", 'utf-8'));
    const mint = new PublicKey(launchdata.mint);
    const slippage = 5;
    const pumpSdk = new PumpSdk(connection);

    const global = await pumpSdk.fetchGlobal();
    const sellState = await pumpSdk.fetchSellState(mint, creator);
    
    const tokenAmount = new BN(config.sellAmountToken * 1e9);
    const solAmount = getSellSolAmountFromTokenAmount(global, sellState.bondingCurve, tokenAmount);
    
    const sellInstructions = await pumpSdk.sellInstructions({
      global: global,   
      bondingCurveAccountInfo: sellState.bondingCurveAccountInfo,
      bondingCurve: sellState.bondingCurve,
      mint: mint,
      user: wallet.publicKey,
      amount: tokenAmount,
      solAmount: solAmount,
      slippage
    });
    
    const transaction = new Transaction();
    sellInstructions.forEach(ix => transaction.add(ix));
    
    const signature = await sendAndConfirmTransaction(connection, transaction, [wallet]);
    
    console.log(' Sell completed!');
    console.log('🔗 Transaction:', signature);
    console.log('💰 Sold:', config.sellAmountToken.toString(), 'tokens');
    
    return signature;
    
  } catch (error) {
    console.error('❌ Error performing sell:', error);
    throw error;
  }
}
sellTokens()
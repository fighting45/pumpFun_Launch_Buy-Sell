const { PumpSdk, getBuyTokenAmountFromSolAmount } = require('@pump-fun/pump-sdk');
const { Keypair, Connection, PublicKey, Transaction, sendAndConfirmTransaction } = require('@solana/web3.js');
const fs = require('fs');
const BN = require('bn.js');
const bs58 = require('bs58');
const config = require('../config/config');



async function buyTokens() {
  try {

    console.log('💸 Performing buy tx...');
    
    const connection = new Connection(config.rpcUrl,"confirmed");
    const secretKey = bs58.decode(config.walletPrivateKey);
    const wallet = Keypair.fromSecretKey(secretKey);
    const buyAmountSOL = config.buyAmountSol;
    const creator = wallet.publicKey;
    const launchdata = JSON.parse(fs.readFileSync("./token-launch-info.json", 'utf-8'));
    const mint = new PublicKey(launchdata.mint);
    const slippage = 0.05;
    const pumpSdk = new PumpSdk(connection);

    const global = await pumpSdk.fetchGlobal();
    const buyState = await pumpSdk.fetchBuyState(mint, creator);
    
    const solAmount = new BN(config.buyAmountSol * 1e9);
    const tokenAmount = getBuyTokenAmountFromSolAmount(global, buyState.bondingCurve, solAmount);
    
    const buyInstructions = await pumpSdk.buyInstructions({
      global: global,
      bondingCurveAccountInfo: buyState.bondingCurveAccountInfo,
      bondingCurve: buyState.bondingCurve,
      associatedUserAccountInfo: buyState.associatedUserAccountInfo,
      mint: mint,
      user: wallet.publicKey,
      amount: tokenAmount,
      solAmount: solAmount,
      slippage
    });
    
    const transaction = new Transaction();
    buyInstructions.forEach(ix => transaction.add(ix));
    
    const signature = await sendAndConfirmTransaction(connection, transaction, [wallet]);
    
    console.log('✅ Additional buy completed!');
    console.log('🔗 Transaction:', signature);
    console.log('💰 Bought:', tokenAmount.toString(), 'tokens');
    
    return signature;
    
  } catch (error) {
    console.error('❌ Error performing buy:', error);
    throw error;
  }
}
buyTokens()
const { PumpSdk, getBuyTokenAmountFromSolAmount } = require('@pump-fun/pump-sdk');
const { Keypair, Connection, Transaction, sendAndConfirmTransaction } = require('@solana/web3.js');
const fs = require('fs');
const BN = require('bn.js');
const bs58 = require('bs58');
const config = require('../config/config');

const TOKEN_CONFIG = {
  name: config.name,
  symbol: config.symbol, 
  uri: config.imageUri,
  initialBuyAmountSOL:config.initialBuyAmountSOL,
  slippage: config.slippage
};

async function createTokenMetadata() {

  const metadata = {
    name: config.name,
    symbol: config.symbol,
    description: config.description,
    image: config.imageUri,
    external_url: config.externalUrl,
    attributes: [],
    properties: {
      files: [
        {
          uri: config.imageUri,
          type: "image/png"
        }
      ],
      category: "image"
    }
  };
  
  console.log('📋 Sample metadata structure:');
  console.log(JSON.stringify(metadata, null, 2));
  console.log('⚠️  Upload this to IPFS and update TOKEN_CONFIG.uri');
  
  return metadata;
}

async function launchToken() {

  try {
    console.log('🚀 Starting token launch on Pump.fun...');

    const connection = new Connection(config.rpcUrl,"confirmed");
    const secretKey = bs58.decode(config.walletPrivateKey);
    const wallet = Keypair.fromSecretKey(secretKey);
    const creator = wallet.publicKey;
    
    console.log('📝 Creator wallet:', creator.toBase58());
    
    const balance = await connection.getBalance(creator);
    console.log('💰 Wallet balance:', balance / 1e9, 'SOL');
    
    const requiredBalance = (config.initialBuyAmountSOL + 0.05) * 1e9; // +0.05 for fees
    if (balance < requiredBalance) {
      throw new Error(`Insufficient SOL balance. Need at least ${requiredBalance / 1e9} SOL.`);
    }
  
    const pumpSdk = new PumpSdk(connection);
    
    const mintKeypair = Keypair.generate();
    const mint = mintKeypair.publicKey;
    
    console.log('🪙 Generated mint address:', mint.toBase58());
    
    console.log('🌐 Fetching global state...');

    const global = await pumpSdk.fetchGlobal();
    
    console.log('⚡ Creating token creation instruction...');

    const createInstruction = await pumpSdk.createInstruction({
      mint: mint,
      name: config.name,
      symbol: config.symbol,
      uri: config.imageUri,
      creator: creator,
      user: creator,
    });

    const createTransaction = new Transaction().add(createInstruction);
    createTransaction.feePayer = creator;
    
    const { blockhash: createBlockhash } = await connection.getLatestBlockhash();
    createTransaction.recentBlockhash = createBlockhash;
    
    console.log('🔨 Creating token...');

    const createSignature = await sendAndConfirmTransaction(
      connection,
      createTransaction,
      [wallet, mintKeypair], // Both wallet and mint keypair need to sign
      { commitment: 'confirmed' }
    );
    
    console.log('✅ Token created! Signature:', createSignature);

    //initial buy logic

    let buySignature = null;

    if (TOKEN_CONFIG.initialBuyAmountSOL > 0) {
      
      const buyState = await pumpSdk.fetchBuyState(mint, creator);
      const solAmount = new BN(config.initialBuyAmountSOL * 1e9);
      const tokenAmount = getBuyTokenAmountFromSolAmount(global, buyState.bondingCurve, solAmount);
      const buyInstructions = await pumpSdk.buyInstructions({
        global: global,
        bondingCurveAccountInfo: buyState.bondingCurveAccountInfo,
        bondingCurve: buyState.bondingCurve,
        associatedUserAccountInfo: buyState.associatedUserAccountInfo,
        mint: mint,
        user: creator,
        amount: tokenAmount,
        solAmount: solAmount,
        slippage: config.slippage,
      });

      console.log('💸 Initial buy calculation:');
      console.log(`SOL Amount: ${config.initialBuyAmountSOL} SOL`);
      console.log(`Expected Token Amount: ${tokenAmount.toString()}`);
      console.log('📦 Creating buy transaction instructions...');
    
    const buyTransaction = new Transaction();
    buyInstructions.forEach(ix => buyTransaction.add(ix));
    buyTransaction.feePayer = creator;
    const { blockhash: buyBlockhash } = await connection.getLatestBlockhash();
    buyTransaction.recentBlockhash = buyBlockhash;

        buySignature = await sendAndConfirmTransaction(
        connection,
        buyTransaction,
        [wallet], 
        { commitment: 'confirmed' }
      );
      console.log('✅ Initial buy completed! Signature:', buySignature);
    }
   
    console.log('✅ Token launched successfully!');
    console.log('🪙 Token Mint:', mint.toBase58());
    console.log('🔗 Create Signature:', createSignature);
  
    const bondingCurve = await pumpSdk.fetchBondingCurve(mint);
    console.log('📊 Bonding Curve Info:');
    console.log(`Virtual Token Reserves: ${bondingCurve.virtualTokenReserves.toString()}`);
    console.log(`Virtual SOL Reserves: ${bondingCurve.virtualSolReserves.toString()}`);
    console.log(`Real Token Reserves: ${bondingCurve.realTokenReserves.toString()}`);
    console.log(`Real SOL Reserves: ${bondingCurve.realSolReserves.toString()}`);
    console.log(`Complete: ${bondingCurve.complete}`);
    
    const tokenInfo = {
      mint: mint.toBase58(),
      creator: creator.toBase58(),
      signature: createSignature,
      bondingCurve: {
        virtualTokenReserves: bondingCurve.virtualTokenReserves.toString(),
        virtualSolReserves: bondingCurve.virtualSolReserves.toString(),
        realTokenReserves: bondingCurve.realTokenReserves.toString(),
        realSolReserves: bondingCurve.realSolReserves.toString(),
        complete: bondingCurve.complete,
      },
      timestamp: new Date().toISOString(),
      config: TOKEN_CONFIG
    };
    
    fs.writeFileSync('./token-launch-info.json', JSON.stringify(tokenInfo, null, 2));
    console.log('💾 Token info saved to token-launch-info.json');
    
    return {
      mint: mint.toBase58(),
      createSignature,
      buySignature,
      bondingCurve
    };
    
  } catch (error) {
    console.error('❌ Error launching token:', error);
    throw error;
  }
}


async function main() {
  try {
    
    
    console.log('\n📝 Creating sample metadata structure...');
    await createTokenMetadata();
    
    console.log('\n⚠️  Ready to launch!');
    
    const result = await launchToken();
    console.log('🎉 Launch completed:', result);
    
    
  } catch (error) {
    console.error('💥 Script failed:', error.message);
    process.exit(1);
  }
}


module.exports = {
  launchToken,
  createTokenMetadata,
};
main();
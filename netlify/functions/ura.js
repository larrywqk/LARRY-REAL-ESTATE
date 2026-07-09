// Netlify serverless function: secure proxy for the URA Property Market
// Information (PMI Resi Transaction) API.
//
// The URA access key lives ONLY in the Netlify environment variable
// URA_KEY (Site settings -> Environment variables). It is never written
// into this file or sent to the browser. The browser only ever calls
// this function's own URL (/.netlify/functions/ura) and gets back the
// URA data — it never sees the key or the daily token.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  const accessKey = process.env.URA_KEY;
  if (!accessKey) {
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'URA_KEY environment variable is not set on this site.' }),
    };
  }

  try {
    // Step 1: exchange the access key for a daily token.
    const tokenResponse = await fetch('https://eservice.ura.gov.sg/uraDataService/insertNewToken/v1', {
      headers: { AccessKey: accessKey },
    });
    const tokenData = await tokenResponse.json();

    if (tokenData.Status !== 'Success' || !tokenData.Result) {
      return {
        statusCode: 502,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: 'Failed to obtain a URA token', details: tokenData }),
      };
    }

    const token = tokenData.Result;

    // Step 2: use the token to fetch private residential transaction data.
    const dataResponse = await fetch(
      'https://eservice.ura.gov.sg/uraDataService/invokeUraDS/v1?service=PMI_Resi_Transaction&batch=1',
      { headers: { AccessKey: accessKey, Token: token } }
    );
    const data = await dataResponse.json();

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify(data),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Unexpected error calling the URA API', message: err.message }),
    };
  }
};

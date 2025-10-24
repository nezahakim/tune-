import { json, type RequestHandler } from '@sveltejs/kit';

// In-memory queue of waiting peers
let waitingQueue: any[] = [];

// Cleanup old entries every 30 seconds
setInterval(() => {
  const now = Date.now();
  waitingQueue = waitingQueue.filter(peer => now - peer.timestamp < 30000);
}, 30000);

export const POST: RequestHandler = async ({ request }) => {
  try {
    const { clientIp, clientPort, sessionId } = await request.json();
    
    if (!clientIp || !clientPort || !sessionId) {
      return json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Check if there's a waiting peer (exclude self)
    const availablePeer = waitingQueue.find(p => p.sessionId !== sessionId);
    
    if (availablePeer) {
      // Match found! Remove from queue and return peer info
      waitingQueue = waitingQueue.filter(p => p.sessionId !== availablePeer.sessionId);
      
      return json({
        matched: true,
        peer: {
          ip: availablePeer.clientIp,
          port: availablePeer.clientPort,
          sessionId: availablePeer.sessionId
        }
      });
    } else {
      // No match yet, add to queue
      const existingIndex = waitingQueue.findIndex(p => p.sessionId === sessionId);
      
      if (existingIndex >= 0) {
        // Update existing entry
        waitingQueue[existingIndex] = {
          clientIp,
          clientPort,
          sessionId,
          timestamp: Date.now()
        };
      } else {
        // Add new entry
        waitingQueue.push({
          clientIp,
          clientPort,
          sessionId,
          timestamp: Date.now()
        });
      }
      
      return json({
        matched: false,
        queuePosition: waitingQueue.length
      });
    }
  } catch (err) {
    console.error('Error in find-peer:', err);
    return json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Optional: GET endpoint for server stats
export async function GET() {
  return json({
    queueSize: waitingQueue.length,
    status: 'running'
  });
}
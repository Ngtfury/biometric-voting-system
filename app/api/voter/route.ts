import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';

const VOTERS_FILE = join(process.cwd(), 'data', 'voters.json');
let lastFingerprintScan = { fingerprintId: null, timestamp: 0 };

// Read voters data
async function getVotersData() {
  try {
    const data = await readFile(VOTERS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading voters file:', error);
    return [];
  }
}

// Write voters data
async function writeVotersData(data: any) {
  try {
    await writeFile(VOTERS_FILE, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Error writing voters file:', error);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  if (action === 'check_fingerprint') {
    // Return the latest fingerprint scan if it occurred within the last 5 seconds
    const now = Date.now();
    if (lastFingerprintScan.fingerprintId && now - lastFingerprintScan.timestamp < 5000) {
      const voters = await getVotersData();
      const voter = voters.find((v: any) => v.fingerprintId === lastFingerprintScan.fingerprintId);
      
      if (voter) {
        return Response.json({
          success: true,
          voter: {
            voterId: voter.voterId,
            name: voter.name,
            photoUrl: voter.photoUrl,
            constituency: voter.constituency,
            gender: voter.gender,
            age: voter.age,
            hasVoted: voter.hasVoted,
          },
        });
      }
    }

    return Response.json({ success: false, voter: null });
  }

  if (action === 'get_all') {
    const voters = await getVotersData();
    return Response.json({ voters });
  }

  // Get single voter by ID
  const voterId = searchParams.get('voterId');
  if (voterId) {
    const voters = await getVotersData();
    const voter = voters.find((v: any) => v.voterId === voterId);
    return Response.json({ voter: voter || null });
  }

  return Response.json({ error: 'Invalid request' }, { status: 400 });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, data } = body;

    if (action === 'fingerprint_scan') {
      // ESP32 sends fingerprint scan data
      lastFingerprintScan = {
        fingerprintId: data.fingerprint_id,
        timestamp: Date.now(),
      };

      return Response.json({ success: true, message: 'Fingerprint scan recorded' });
    }

    if (action === 'register_voter') {
      // Register a new voter
      const voters = await getVotersData();
      const newVoter = {
        voterId: `V${String(voters.length + 1).padStart(3, '0')}`,
        ...data,
        fingerprintId: data.fingerprintId || null,
        faceDescriptor: data.faceDescriptor || [],
        hasVoted: false,
        age: data.dob ? new Date().getFullYear() - new Date(data.dob).getFullYear() : 18,
        createdAt: new Date().toISOString(),
      };

      voters.push(newVoter);
      await writeVotersData(voters);

      return Response.json({ success: true, voter: newVoter });
    }

    if (action === 'get_voter_by_fingerprint') {
      // Get voter by fingerprint ID (from ESP32 scan)
      const fingerprintId = data?.fingerprintId;
      
      if (!fingerprintId) {
         return Response.json({ success: false, message: 'Invalid fingerprint ID' });
      }

      const voters = await getVotersData();
      const voter = voters.find((v: any) => v.fingerprintId === fingerprintId);

      if (voter) {
        return Response.json({
          success: true,
          voter: {
            voterId: voter.voterId,
            name: voter.name,
            dob: voter.dob,
            photoUrl: voter.photoUrl,
            constituency: voter.constituency || 'Unknown',
            gender: voter.gender,
            aadhar: voter.aadhar,
            age: voter.age,
            hasVoted: voter.hasVoted,
            fingerprintId: voter.fingerprintId,
          },
        });
      }

      return Response.json({ success: false, voter: null });
    }

    if (action === 'authorize_vote') {
      // Mark voter as having voted
      const voters = await getVotersData();
      const voter = voters.find((v: any) => v.voterId === data.voterId);

      if (voter) {
        voter.hasVoted = true;
        await writeVotersData(voters);
        return Response.json({ success: true, message: 'Voter authorized to vote' });
      }

      return Response.json({ success: false, message: 'Voter not found' }, { status: 404 });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('API error:', error);
    return Response.json({ error: 'Server error' }, { status: 500 });
  }
}

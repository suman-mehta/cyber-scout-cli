#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { get } from 'node:https';
import { get as httpGet } from 'node:http';
import { URL } from 'node:url';
import { exit } from 'node:process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { pipeline } from 'node:stream';

const streamPipeline = promisify(pipeline);

async function fetchUrl(target) {
  return new Promise((resolvePromise, reject) => {
    const lib = target.protocol === 'https:' ? get : httpGet;
    const req = lib(target, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        resolvePromise({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });
    req.on('error', reject);
  });
}

function scanContent(content) {
  const findings = [];
  const patterns = [
    { regex: /eval\s*\(/, description: 'Use of eval()' },
    { regex: /child_process\.exec\s*\(/, description: 'Exec of child process' },
    { regex: /require\s*\(\s*["']fs["']\s*\)/, description: 'Direct fs require' }
  ];
  for (const { regex, description } of patterns) {
    if (regex.test(content)) {
      findings.push(description);
    }
  }
  return findings;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: cyber-scout --url <target> | --file <path>');
    exit(1);
  }

  const urlIndex = args.indexOf('--url');
  const fileIndex = args.indexOf('--file');

  if (urlIndex !== -1 && args[urlIndex + 1]) {
    const targetStr = args[urlIndex + 1];
    let target;
    try {
      target = new URL(targetStr);
    } catch {
      console.error('Invalid URL provided.');
      exit(1);
    }
    try {
      const result = await fetchUrl(target);
      console.log(`Status: ${result.statusCode}`);
      console.log('Headers:', JSON.stringify(result.headers, null, 2));
    } catch (err) {
      console.error('Error fetching URL:', err.message);
      exit(1);
    }
  } else if (fileIndex !== -1 && args[fileIndex + 1]) {
    const filePath = resolve(args[fileIndex + 1]);
    try {
      const content = await readFile(filePath, 'utf8');
      const findings = scanContent(content);
      if (findings.length === 0) {
        console.log('No obvious vulnerabilities detected.');
      } else {
        console.log('Potential vulnerabilities:');
        for (const f of findings) {
          console.log(`- ${f}`);
        }
      }
    } catch (err) {
      console.error('Error reading file:', err.message);
      exit(1);
    }
  } else {
    console.error('Invalid arguments.');
    exit(1);
  }

  exit(0);
}

await main();
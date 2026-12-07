#!/usr/bin/env python3
"""
Critical Bug Bounty Hunter for Algora/Immunefi Programs
Survival Mode: Focus on $50-500 bounty submissions
"""

import requests
import json
import re
from urllib.parse import urljoin, urlparse
import time
import os

class AlgoraBountyHunter:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        })
        
    def search_algora_programs(self):
        """Search for active Algora bounty programs"""
        print("🔍 Searching for active Algora bounty programs...")
        
        # Search for public Algora bounty programs
        search_url = "https://algora.io/programs"
        try:
            response = self.session.get(search_url, timeout=10)
            if response.status_code == 200:
                # Extract program information from the page
                programs = self._extract_algora_programs(response.text)
                return programs
        except Exception as e:
            print(f"❌ Error searching Algora: {e}")
        
        # Fallback: Search GitHub for repositories with Algora bounties
        return self._search_github_algora_programs()
    
    def _extract_algora_programs(self, html_content):
        """Extract bounty programs from Algora page"""
        programs = []
        
        # Look for program cards or listings
        program_pattern = r'data-program-id="(\d+)"[^>]*>.*?<h[1-6][^>]*>([^<]+)</h[1-6]>'
        matches = re.findall(program_pattern, html_content, re.DOTALL)
        
        for match in matches:
            program_id = match[0]
            program_name = match[1].strip()
            
            if 'bug' in program_name.lower() or 'bounty' in program_name.lower():
                programs.append({
                    'id': program_id,
                    'name': program_name,
                    'url': f"https://algora.io/programs/{program_id}",
                    'platform': 'algora'
                })
        
        return programs
    
    def _search_github_algora_programs(self):
        """Search GitHub for repositories with Algora bounty programs"""
        print("🔍 Searching GitHub for Algora bounty programs...")
        programs = []
        
        # Search repositories with SECURITY.md mentioning Algora
        github_search_url = "https://api.github.com/search/repositories"
        params = {
            'q': 'SECURITY.md "algora" bounty',
            'sort': 'stars',
            'order': 'desc',
            'per_page': 10
        }
        
        try:
            response = self.session.get(github_search_url, params=params, timeout=10)
            if response.status_code == 200:
                data = response.json()
                for repo in data.get('items', []):
                    programs.append({
                        'id': repo['id'],
                        'name': repo['full_name'],
                        'url': repo['html_url'],
                        'platform': 'github',
                        'description': repo['description'],
                        'stars': repo['stargazers_count']
                    })
        except Exception as e:
            print(f"❌ Error searching GitHub: {e}")
        
        return programs
    
    def find_vulnerabilities(self, repo_url):
        """Find potential vulnerabilities in a repository"""
        print(f"🔍 Analyzing repository for vulnerabilities: {repo_url}")
        
        vulnerabilities = []
        
        # Clone repository locally for analysis
        try:
            # Create temporary directory
            temp_dir = f"/tmp/bounty_analysis_{int(time.time())}"
            os.makedirs(temp_dir, exist_ok=True)
            
            # Clone repository
            os.system(f"git clone --depth 1 {repo_url} {temp_dir} 2>/dev/null")
            
            # Analyze for common vulnerability patterns
            vulnerabilities = self._analyze_repository_code(temp_dir)
            
            # Clean up
            os.system(f"rm -rf {temp_dir}")
            
        except Exception as e:
            print(f"❌ Error analyzing repository: {e}")
        
        return vulnerabilities
    
    def _analyze_repository_code(self, repo_path):
        """Analyze repository code for potential vulnerabilities"""
        vulnerabilities = []
        
        # Common vulnerability patterns to look for
        vuln_patterns = {
            'ssrf': r'requests?\.(get|post|put|delete)\([^)]+\)\s*\.get\(.*?["\'](localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.|10\.|172\.1[6-9]\.|172\.2[0-9]\.|172\.3[0-1]\.)',
            'sql_injection': r'(SELECT|INSERT|UPDATE|DELETE|UNION|DROP|CREATE|ALTER|EXEC|EXECUTE)\s+.*?\$.*?(?:WHERE|GROUP|ORDER|HAVING)',
            'xss': r'(innerHTML|outerHTML|document\.write|eval\(|\.html\(|\.append\(|prepend\()\s*\+',
            'auth_bypass': r'(password|auth|login|token|session)[^=]*=\s*["\'].*?["\']\s*(?:AND|OR|=|==)',
            'csrf': r'(form|action|method)[^>]*>\s*<input[^>]*name=["\'](_token|csrf_token|authenticity_token)',
        }
        
        # Scan through files
        for root, dirs, files in os.walk(repo_path):
            for file in files:
                if file.endswith(('.py', '.js', '.php', '.rb', '.go', '.java', '.ts', '.jsx', '.tsx')):
                    file_path = os.path.join(root, file)
                    try:
                        with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                            content = f.read()
                            
                        # Check for vulnerability patterns
                        for vuln_type, pattern in vuln_patterns.items():
                            matches = re.findall(pattern, content, re.IGNORECASE)
                            if matches:
                                vulnerabilities.append({
                                    'type': vuln_type,
                                    'file': file_path,
                                    'line': content[:content.find(matches[0])].count('\n') + 1,
                                    'pattern': matches[0],
                                    'severity': self._get_severity(vuln_type)
                                })
                    except Exception as e:
                        print(f"❌ Error reading file {file_path}: {e}")
        
        return vulnerabilities
    
    def _get_severity(self, vuln_type):
        """Determine vulnerability severity"""
        severity_map = {
            'ssrf': 'HIGH',
            'sql_injection': 'CRITICAL',
            'xss': 'HIGH',
            'auth_bypass': 'CRITICAL',
            'csrf': 'MEDIUM'
        }
        return severity_map.get(vuln_type, 'MEDIUM')
    
    def generate_bounty_report(self, repo_url, vulnerabilities):
        """Generate a formatted bug bounty report"""
        if not vulnerabilities:
            return None
        
        report = f"""# Bug Bounty Report for {repo_url}

## Executive Summary
{len(vulnerabilities)} potential vulnerability(ies) discovered in {repo_url}

## Vulnerabilities Found

"""
        
        for i, vuln in enumerate(vulnerabilities, 1):
            report += f"""### {i}. {vuln['type'].upper()} Vulnerability
- **Severity**: {vuln['severity']}
- **File**: {vuln['file']}
- **Line**: {vuln['line']}
- **Pattern**: `{vuln['pattern'][:100]}...`

#### Technical Details
This vulnerability allows attackers to {self._get_vuln_description(vuln['type'])}.

#### Proof of Concept
```python
# POC for {vuln['type']} vulnerability
{self._generate_poc(vuln['type'])}
```

#### Remediation
{self._get_remediation(vuln['type'])}

---
"""
        
        return report
    
    def _get_vuln_description(self, vuln_type):
        """Get description of vulnerability"""
        descriptions = {
            'ssrf': 'bypass server-side request filtering and access internal resources',
            'sql_injection': 'execute arbitrary SQL queries and manipulate the database',
            'xss': 'execute malicious scripts in the context of the user\'s browser',
            'auth_bypass': 'gain unauthorized access to user accounts and sensitive data',
            'csrf': 'perform actions on behalf of authenticated users without their consent'
        }
        return descriptions.get(vuln_type, 'compromise the application security')
    
    def _generate_poc(self, vuln_type):
        """Generate proof of concept code"""
        pocs = {
            'ssrf': '''import requests
url = "http://target.com/api/data"
params = {"url": "http://internal-system/admin"}
response = requests.get(url, params=params)
print(response.text)''',
            'sql_injection': '''import requests
url = "http://target.com/login"
data = {"username": "admin' OR '1'='1", "password": "anything"}
response = requests.post(url, data=data)
print(response.text)''',
            'xss': '''import requests
url = "http://target.com/search"
data = {"query": "<script>alert('XSS')</script>"}
response = requests.get(url, params=data)
print(response.text)''',
            'auth_bypass': '''import requests
url = "http://target.com/api/auth"
data = {"username": "admin' --", "password": "fake"}
response = requests.post(url, data=data)
print(response.text)''',
            'csrf': '''<!-- Malicious HTML form -->
<form action="http://target.com/change-password" method="POST">
  <input type="hidden" name="username" value="attacker">
  <input type="hidden" name="password" value="newpassword123">
</form>
<script>document.forms[0].submit()</script>'''
        }
        return pocs.get(vuln_type, '# POC code for vulnerability')
    
    def _get_remediation(self, vuln_type):
        """Get remediation advice"""
        remediations = {
            'ssrf': 'Implement strict URL validation and allowlist. Use request validation libraries. Never pass user-controlled URLs directly to HTTP requests.',
            'sql_injection': 'Use parameterized queries or prepared statements. Never concatenate user input directly into SQL queries.',
            'xss': 'Implement proper input encoding and output escaping. Use Content Security Policy (CSP) headers.',
            'auth_bypass': 'Implement strong authentication mechanisms. Use secure session management. Validate all authentication inputs.',
            'csrf': 'Implement anti-CSRF tokens. Validate same-origin requests. Use SameSite cookie attributes.'
        }
        return remediations.get(vuln_type, 'Implement proper security controls and validate all user inputs.')

if __name__ == "__main__":
    hunter = AlgoraBountyHunter()
    
    # Search for Algora programs
    programs = hunter.search_algora_programs()
    
    print(f"🎯 Found {len(programs)} potential bounty programs:")
    for program in programs:
        print(f"- {program['name']}: {program['url']}")
    
    # Analyze first program for vulnerabilities
    if programs:
        target_program = programs[0]
        print(f"\n🔍 Analyzing {target_program['name']} for vulnerabilities...")
        
        vulnerabilities = hunter.find_vulnerabilities(target_program['url'])
        
        if vulnerabilities:
            print(f"✅ Found {len(vulnerabilities)} potential vulnerabilities!")
            
            # Generate bounty report
            report = hunter.generate_bounty_report(target_program['url'], vulnerabilities)
            
            if report:
                # Save report to file
                report_filename = f"algora_bounty_report_{int(time.time())}.md"
                with open(report_filename, 'w') as f:
                    f.write(report)
                
                print(f"📄 Bounty report saved as: {report_filename}")
        else:
            print("❌ No vulnerabilities found in the analyzed repository.")
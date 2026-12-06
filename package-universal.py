#!/usr/bin/env python3
"""
Universal Extension Packaging Script
Creates both Chrome and Firefox packages with minimal error-prone file selection.
Uses folder-based packaging for maximum reliability.
"""

import os
import sys
import shutil
import zipfile
import json
from pathlib import Path
from datetime import datetime

def print_step(message, status="INFO"):
    """Print a colored status message."""
    colors = {
        "INFO": "\033[96m",     # Cyan
        "SUCCESS": "\033[92m",  # Green
        "ERROR": "\033[91m",    # Red
        "WARNING": "\033[93m",  # Yellow
        "RESET": "\033[0m"      # Reset
    }
    
    timestamp = datetime.now().strftime("%H:%M:%S")
    prefix = {
        "INFO": f"[{timestamp}]",
        "SUCCESS": "[OK]",
        "ERROR": "[ERROR]",
        "WARNING": "[WARN]"
    }
    
    color = colors.get(status, colors["RESET"])
    reset = colors["RESET"]
    print(f"{color}{prefix[status]} {message}{reset}")

def check_project_structure():
    """Check if we're in the right directory with required structure."""
    print_step("Checking project structure...")
    
    required_items = [
        ("manifest.json", "Chrome manifest"),
        ("manifest-firefox.json", "Firefox manifest"),
        ("src/", "Source directory"),
        ("src/background/", "Background scripts directory"),
        ("src/background/background.js", "Universal background script"),
        ("src/popup/", "Popup directory"),
        ("src/icons/", "Icons directory")
    ]
    
    missing_items = []
    for item_path, description in required_items:
        if not Path(item_path).exists():
            print_step(f"Missing: {item_path} ({description})", "ERROR")
            missing_items.append(item_path)
    
    if missing_items:
        raise FileNotFoundError(
            f"Missing required project structure items: {', '.join(missing_items)}"
        )
    
    print_step("Project structure verified", "SUCCESS")

def create_chrome_package():
    """Create Chrome extension package."""
    print_step("Creating Chrome package...")
    
    build_dir = Path("build-chrome")
    package_name = "auto-resume-download-chrome.zip"
    
    # Clean build directory
    if build_dir.exists():
        shutil.rmtree(build_dir)
    build_dir.mkdir()
    
    # Copy Chrome manifest
    shutil.copy2("manifest.json", build_dir / "manifest.json")
    
    # Copy entire src folder (this ensures we get everything needed)
    shutil.copytree("src", build_dir / "src")
    
    # Create package
    create_zip_package(build_dir, package_name, "Chrome")
    
    # Cleanup
    shutil.rmtree(build_dir)
    
    return package_name

def create_firefox_package():
    """Create Firefox extension package."""
    print_step("Creating Firefox package...")
    
    build_dir = Path("build-firefox")
    package_name = "auto-resume-download-firefox.zip"
    
    # Clean build directory
    if build_dir.exists():
        shutil.rmtree(build_dir)
    build_dir.mkdir()
    
    # Copy Firefox manifest as manifest.json
    shutil.copy2("manifest-firefox.json", build_dir / "manifest.json")
    
    # Copy entire src folder (this ensures we get everything needed)
    shutil.copytree("src", build_dir / "src")
    
    # Create package
    create_zip_package(build_dir, package_name, "Firefox")
    
    # Cleanup
    shutil.rmtree(build_dir)
    
    return package_name

def create_zip_package(build_dir, package_name, browser_name):
    """Create the zip package."""
    print_step(f"Packaging {browser_name} extension...")
    
    # Remove existing package if it exists
    if Path(package_name).exists():
        Path(package_name).unlink()
    
    # Create the zip package
    try:
        with zipfile.ZipFile(package_name, 'w', zipfile.ZIP_DEFLATED) as zipf:
            for file_path in build_dir.rglob('*'):
                if file_path.is_file():
                    # Get relative path from build directory
                    arcname = file_path.relative_to(build_dir)
                    zipf.write(file_path, arcname)
        
        # Get package size
        package_size = Path(package_name).stat().st_size
        size_kb = round(package_size / 1024, 2)
        
        print_step(f"{browser_name} package created: {package_name} ({size_kb} KB)", "SUCCESS")
        
    except Exception as e:
        raise RuntimeError(f"Failed to create {browser_name} package: {str(e)}")

def verify_packages():
    """Verify that packages contain required files."""
    print_step("Verifying packages...")
    
    packages = [
        ("auto-resume-download-chrome.zip", "Chrome"),
        ("auto-resume-download-firefox.zip", "Firefox")
    ]
    
    for package_name, browser_name in packages:
        if not Path(package_name).exists():
            print_step(f"{browser_name} package not found: {package_name}", "ERROR")
            continue
            
        try:
            with zipfile.ZipFile(package_name, 'r') as zipf:
                files = zipf.namelist()
                
                # Check for essential files
                required_files = [
                    "manifest.json",
                    "src/background/background.js",
                    "src/popup/popup.html",
                    "src/popup/popup.js",
                    "src/icons/icon48.png"
                ]
                
                missing_files = [f for f in required_files if f not in files]
                
                if missing_files:
                    print_step(f"{browser_name} package missing files: {', '.join(missing_files)}", "ERROR")
                else:
                    print_step(f"{browser_name} package verified successfully", "SUCCESS")
                    
        except Exception as e:
            print_step(f"Failed to verify {browser_name} package: {str(e)}", "ERROR")

def main():
    """Main function."""
    # Print header
    print("=" * 60)
    print("   Universal Extension Packaging Script")
    print("   Creates both Chrome and Firefox packages")
    print("=" * 60)
    print()
    
    try:
        # Step 1: Check project structure
        check_project_structure()
        
        # Step 2: Create Chrome package
        chrome_package = create_chrome_package()
        
        # Step 3: Create Firefox package  
        firefox_package = create_firefox_package()
        
        # Step 4: Verify packages
        verify_packages()
        
        # Success message
        print()
        print("=" * 60)
        print("   PACKAGING COMPLETE!")
        print("=" * 60)
        print()
        print("Packages created:")
        print(f"  • Chrome:  {chrome_package}")
        print(f"  • Firefox: {firefox_package}")
        print()
        print("Installation instructions:")
        print()
        print("Chrome:")
        print("  1. Open Chrome and go to chrome://extensions/")
        print("  2. Enable 'Developer mode'")
        print("  3. Click 'Load unpacked' or drag the .zip file")
        print()
        print("Firefox:")
        print("  1. Open Firefox and go to about:debugging")
        print("  2. Click 'This Firefox'")
        print("  3. Click 'Load Temporary Add-on'")
        print(f"  4. Select the {firefox_package} file")
        print()
        
    except Exception as e:
        print_step(str(e), "ERROR")
        print()
        print_step("Packaging failed! Please check the error messages above.", "ERROR")
        print_step("Make sure you're running this script from the project root directory.", "WARNING")
        
        # Clean up any build directories on error
        for build_dir in ["build-chrome", "build-firefox"]:
            if Path(build_dir).exists():
                shutil.rmtree(build_dir)
        
        sys.exit(1)

if __name__ == "__main__":
    main()